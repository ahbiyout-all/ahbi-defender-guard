use std::path::Path;
use std::process::Command;
use tauri::command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(serde::Serialize)]
struct CommandResult {
    success: bool,
    output: Option<String>,
    error: Option<String>,
}

#[cfg(windows)]
#[link(name = "shell32")]
extern "system" {
    fn ShellExecuteW(
        hwnd: *mut std::ffi::c_void,
        lp_operation: *const u16,
        lp_file: *const u16,
        lp_parameters: *const u16,
        lp_directory: *const u16,
        n_show_cmd: i32,
    ) -> *mut std::ffi::c_void;
}

fn normalize_allowed_external_url(raw_url: &str) -> Option<String> {
    let trimmed = raw_url.trim();
    let has_https = trimmed
        .get(..8)
        .map(|prefix| prefix.eq_ignore_ascii_case("https://"))
        .unwrap_or(false);
    if !has_https
        || trimmed.contains('\\')
        || trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return None;
    }
    let rest = &trimmed[8..];
    let authority = rest.split(&['/', '?', '#'][..]).next().unwrap_or("");
    if authority.is_empty() || authority.contains('@') {
        return None;
    }
    let host_part = authority.to_ascii_lowercase();

    let allowed = matches!(
        host_part.as_str(),
        "github.com"
            | "objects.githubusercontent.com"
            | "github-releases.githubusercontent.com"
            | "ahbiyoutvibe.blogspot.com"
            | "cisnet.co.kr"
            | "www.cisnet.co.kr"
    );
    if allowed {
        Some(format!("https://{}", rest))
    } else {
        None
    }
}

const POWERSHELL_PATHS: [&str; 4] = [
    "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
    "C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe",
    "X:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
    "powershell.exe",
];

#[command]
async fn run_powershell(script: String) -> CommandResult {
    let full_script = format!(
        "$OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         chcp 65001 >$null;\n\
         {}",
        script
    );

    use base64::{engine::general_purpose, Engine as _};
    let utf16: Vec<u16> = full_script.encode_utf16().collect();
    let mut utf16_bytes = Vec::with_capacity(utf16.len() * 2);
    for &u in &utf16 {
        utf16_bytes.extend_from_slice(&u.to_le_bytes());
    }
    let encoded_command = general_purpose::STANDARD.encode(&utf16_bytes);

    let mut output = None;
    for path in POWERSHELL_PATHS.iter() {
        let mut cmd = Command::new(path);
        #[cfg(windows)]
        cmd.creation_flags(CREATE_NO_WINDOW);
        cmd.args([
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-NonInteractive",
            "-EncodedCommand",
            &encoded_command,
        ]);

        if let Ok(out) = cmd.output() {
            output = Some(out);
            break;
        }
    }

    match output {
        Some(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            let clean_stderr = if let Some(idx) = stderr.find("#< CLIXML") {
                stderr[..idx].trim().to_string()
            } else {
                stderr.trim().to_string()
            };

            let marker_error = stdout
                .lines()
                .find_map(|line| line.trim().strip_prefix("::ERROR::"))
                .map(|msg| msg.trim().to_string());

            let has_marker_err = marker_error.is_some();
            let error = marker_error.or_else(|| {
                if clean_stderr.is_empty() {
                    None
                } else {
                    Some(clean_stderr)
                }
            });

            CommandResult {
                success: output.status.success() && !has_marker_err,
                output: if stdout.is_empty() { None } else { Some(stdout) },
                error,
            }
        }
        None => CommandResult {
            success: false,
            output: None,
            error: Some("PowerShell executable not found on this system.".to_string()),
        },
    }
}

#[command]
async fn get_path(name: String) -> Result<String, String> {
    match name.as_str() {
        "documents" => {
            if let Some(user_dirs) = directories::UserDirs::new() {
                if let Some(doc_dir) = user_dirs.document_dir() {
                    return Ok(doc_dir.to_string_lossy().into_owned());
                }
            }
            Ok("C:\\".to_string())
        }
        "desktop" => {
            if let Some(user_dirs) = directories::UserDirs::new() {
                if let Some(desktop_dir) = user_dirs.desktop_dir() {
                    return Ok(desktop_dir.to_string_lossy().into_owned());
                }
            }
            Ok("C:\\".to_string())
        }
        "exe" => Ok(std::env::current_exe()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned()),
        _ => Ok(String::new()),
    }
}

#[command]
async fn save_file(filename: String, content: String, folder: Option<String>) -> CommandResult {
    use std::fs;
    use std::path::PathBuf;

    let safe_name = match Path::new(&filename).file_name().and_then(|n| n.to_str()) {
        Some(n) => {
            let t = n.trim();
            if t.is_empty()
                || t == "."
                || t == ".."
                || t.chars().any(|c| {
                    c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*')
                })
            {
                return CommandResult {
                    success: false,
                    output: None,
                    error: Some("Invalid filename.".to_string()),
                };
            }
            t.to_string()
        }
        None => {
            return CommandResult {
                success: false,
                output: None,
                error: Some("Invalid filename.".to_string()),
            }
        }
    };

    let mut path = PathBuf::new();
    if let Some(f) = folder {
        let p = PathBuf::from(&f);
        if !p.is_absolute() {
            return CommandResult {
                success: false,
                output: None,
                error: Some("Folder path must be absolute.".to_string()),
            };
        }
        path.push(p);
    } else if let Some(user_dirs) = directories::UserDirs::new() {
        if let Some(doc_dir) = user_dirs.document_dir() {
            path.push(doc_dir);
        }
    }

    if !path.exists() {
        if let Err(e) = fs::create_dir_all(&path) {
            return CommandResult {
                success: false,
                output: None,
                error: Some(e.to_string()),
            };
        }
    }

    let is_json = safe_name.to_ascii_lowercase().ends_with(".json");
    let has_bom = content.starts_with('\u{FEFF}');
    let payload = if is_json || has_bom {
        content
    } else {
        format!("\u{FEFF}{}", content)
    };

    path.push(safe_name);
    match fs::write(&path, payload) {
        Ok(_) => CommandResult {
            success: true,
            output: Some(path.to_string_lossy().into_owned()),
            error: None,
        },
        Err(e) => CommandResult {
            success: false,
            output: None,
            error: Some(e.to_string()),
        },
    }
}

#[command]
async fn check_is_admin() -> bool {
    #[cfg(windows)]
    {
        for cmd_path in ["C:\\Windows\\System32\\cmd.exe", "cmd.exe"] {
            if let Ok(output) = Command::new(cmd_path)
                .creation_flags(CREATE_NO_WINDOW)
                .args(["/c", "net session"])
                .output()
            {
                return output.status.success();
            }
        }
    }
    true
}

#[command]
async fn restart_as_admin() -> CommandResult {
    #[cfg(windows)]
    {
        if let Ok(exe_path) = std::env::current_exe() {
            let exe_str = exe_path.to_string_lossy().to_string();
            let ps_script = format!("Start-Process -FilePath '{}' -Verb RunAs", exe_str.replace('\'', "''"));
            for ps_path in POWERSHELL_PATHS.iter() {
                if Command::new(ps_path)
                    .creation_flags(CREATE_NO_WINDOW)
                    .args([
                        "-NoProfile",
                        "-ExecutionPolicy",
                        "Bypass",
                        "-WindowStyle",
                        "Hidden",
                        "-Command",
                        &ps_script,
                    ])
                    .spawn()
                    .is_ok()
                {
                    break;
                }
            }
            std::process::exit(0);
        }
    }
    CommandResult {
        success: true,
        output: Some("Restarting as admin...".to_string()),
        error: None,
    }
}

#[command]
async fn get_app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[command]
async fn open_external(app: tauri::AppHandle, url: String) -> CommandResult {
    let Some(safe_url) = normalize_allowed_external_url(&url) else {
        return CommandResult {
            success: false,
            output: None,
            error: Some("Blocked external URL host or protocol.".to_string()),
        };
    };

    #[cfg(windows)]
    {
        let (tx, rx) = std::sync::mpsc::sync_channel::<isize>(1);
        let url_for_main = safe_url.clone();
        if app
            .run_on_main_thread(move || {
                let mut open_wide: Vec<u16> = "open".encode_utf16().collect();
                open_wide.push(0);
                let mut url_wide: Vec<u16> = url_for_main.encode_utf16().collect();
                url_wide.push(0);

                let code = unsafe {
                    ShellExecuteW(
                        std::ptr::null_mut(),
                        open_wide.as_ptr(),
                        url_wide.as_ptr(),
                        std::ptr::null(),
                        std::ptr::null(),
                        1, // SW_SHOWNORMAL
                    ) as isize
                };
                let _ = tx.send(code);
            })
            .is_ok()
        {
            if let Ok(code) = rx.recv_timeout(std::time::Duration::from_secs(4)) {
                if code > 32 {
                    return CommandResult {
                        success: true,
                        output: Some(safe_url),
                        error: None,
                    };
                }
            }
        }

        let mut last_err = None;
        for explorer_path in ["C:\\Windows\\explorer.exe", "explorer.exe"] {
            if explorer_path.contains('\\') && !Path::new(explorer_path).exists() {
                continue;
            }
            match Command::new(explorer_path).arg(&safe_url).spawn() {
                Ok(_) => {
                    return CommandResult {
                        success: true,
                        output: Some(safe_url),
                        error: None,
                    };
                }
                Err(e) => {
                    last_err = Some(e.to_string());
                }
            }
        }

        for rundll_path in ["C:\\Windows\\System32\\rundll32.exe", "rundll32.exe"] {
            if rundll_path.contains('\\') && !Path::new(rundll_path).exists() {
                continue;
            }
            match Command::new(rundll_path)
                .args(["url.dll,FileProtocolHandler", &safe_url])
                .spawn()
            {
                Ok(_) => {
                    return CommandResult {
                        success: true,
                        output: Some(safe_url),
                        error: None,
                    };
                }
                Err(e) => {
                    last_err = Some(e.to_string());
                }
            }
        }

        return CommandResult {
            success: false,
            output: None,
            error: last_err.or_else(|| Some("Failed to open external URL in default browser.".to_string())),
        };
    }

    #[cfg(not(windows))]
    {
        let _ = app;
        let _ = safe_url;
        CommandResult {
            success: false,
            output: None,
            error: Some("External launcher is only supported on Windows.".to_string()),
        }
    }
}

#[command]
async fn quit_app() {
    std::process::exit(0);
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_log::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            run_powershell,
            get_path,
            save_file,
            check_is_admin,
            restart_as_admin,
            get_app_version,
            open_external,
            quit_app
        ])
        .setup(|app| {
            let _window = tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::App("index.html".into()),
            )
            .title("AhBi Defender Guard")
            .inner_size(1240.0, 820.0)
            .min_inner_size(860.0, 600.0)
            .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
