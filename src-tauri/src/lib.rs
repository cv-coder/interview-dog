mod audio;
mod resume;

#[tauri::command]
fn parse_resume(file_path: String) -> Result<String, String> {
    resume::parse_file(&file_path).map_err(|e| e.to_string())
}

#[tauri::command]
async fn start_audio_capture(
    window: tauri::Window,
    source: String,
) -> Result<(), String> {
    let source = match source.as_str() {
        "microphone" => audio::CaptureSource::Microphone,
        "system" => audio::CaptureSource::System,
        "both" => audio::CaptureSource::Both,
        _ => return Err("Invalid source".to_string()),
    };

    audio::start_capture(window, source).map_err(|e| e.to_string())
}

#[tauri::command]
async fn stop_audio_capture() -> Result<(), String> {
    audio::stop_capture().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            parse_resume,
            start_audio_capture,
            stop_audio_capture,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
