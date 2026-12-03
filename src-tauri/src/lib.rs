use std::process::Command;
use std::os::windows::process::CommandExt;
use tauri::command;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(serde::Serialize)]
struct CommandResult {
    success: bool,
    output: Option<String>,
    error: Option<String>,
}

#[command]
async fn run_powershell(script: String) -> CommandResult {
    let full_script = format!(
        "$OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);\n\
         chcp 65001 >$null;\n\
         {}",
        script
    );

    use base64::{Engine as _, engine::general_purpose};
    let utf16: Vec<u16> = full_script.encode_utf16().collect();
    let mut utf16_bytes = Vec::with_capacity(utf16.len() * 2);
    for &u in &utf16 {
        utf16_bytes.extend_from_slice(&u.to_le_bytes());
    }
    let encoded_command = general_purpose::STANDARD.encode(&utf16_bytes);

    let ps_paths = [
        "powershell.exe",
        "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        "C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe",
        "X:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
    ];

    let mut output = None;
    for path in ps_paths.iter() {
        if let Ok(out) = Command::new(path)
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-NonInteractive", "-EncodedCommand", &encoded_command])
            .output()
        {
            output = Some(out);
            break;
        }
    }

    match output {
        Some(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout).to_string();
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            let clean_stderr = if let Some(idx) = stderr.find("#< CLIXML") {
                stderr[..idx].trim().to_string()
            } else {
                stderr.trim().to_string()
            };

            CommandResult {
                success: output.status.success() && !stdout.contains("::ERROR::"),
                output: if stdout.is_empty() { None } else { Some(stdout) },
                error: if clean_stderr.is_empty() { None } else { Some(clean_stderr) },
            }
        }
        None => CommandResult {
            success: false,
            output: None,
            error: Some("PowerShell executable not found on this system.".to_string()),
        }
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
        "exe" => Ok(std::env::current_exe().unwrap_or_default().to_string_lossy().into_owned()),
        _ => Ok("".to_string()),
    }
}

#[command]
async fn save_file(filename: String, content: String, folder: Option<String>) -> CommandResult {
    use std::fs;
    use std::path::PathBuf;

    let mut path = PathBuf::new();
    if let Some(f) = folder {
        path.push(f);
    } else if let Some(user_dirs) = directories::UserDirs::new() {
        if let Some(doc_dir) = user_dirs.document_dir() {
            path.push(doc_dir);
        }
    }

    if !path.exists() {
        if let Err(e) = fs::create_dir_all(&path) {
            return CommandResult { success: false, output: None, error: Some(e.to_string()) };
        }
    }

    path.push(filename);
    match fs::write(&path, content) {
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
        if let Ok(output) = Command::new("cmd.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(&["/c", "net session"])
            .output()
        {
            return output.status.success();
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
            let ps_script = format!("Start-Process -FilePath '{}' -Verb RunAs", exe_str.replace("'", "''"));
            let _ = Command::new("powershell.exe")
                .creation_flags(CREATE_NO_WINDOW)
                .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", &ps_script])
                .spawn();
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
            .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
