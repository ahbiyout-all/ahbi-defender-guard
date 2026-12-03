// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::env;
use std::process::Command;

fn is_elevated() -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        if let Ok(status) = Command::new("cmd")
            .args(&["/c", "net session >nul 2>&1"])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
        {
            return status.success();
        }
    }
    true
}

fn ensure_elevation() -> bool {
    #[cfg(windows)]
    {
        let args: Vec<String> = env::args().collect();
        if args.iter().any(|a| a == "--elevated" || a == "--no-elevate") {
            return true;
        }

        if !is_elevated() {
            if let Ok(current_exe) = env::current_exe() {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;

                let mut forward_args = Vec::new();
                for arg in args.iter().skip(1) {
                    forward_args.push(format!("'{}'", arg.replace('\'', "''")));
                }
                forward_args.push("'--elevated'".to_string());
                let arg_str = forward_args.join(", ");

                let ps_cmd = format!(
                    "Start-Process -FilePath '{}' -ArgumentList @({}) -Verb RunAs",
                    current_exe.to_string_lossy().replace('\'', "''"),
                    arg_str
                );

                let _ = Command::new("powershell")
                    .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &ps_cmd])
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn();

                return false;
            }
        }
    }
    true
}

fn main() {
    if !ensure_elevation() {
        std::process::exit(0);
    }

    app_lib::run()
}
