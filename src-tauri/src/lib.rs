// アプリケーションロジックはTypeScript側に置く。ここではTauriの起動とプラグイン登録だけを行う。
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        // CORSに対応していないAIサービスを呼び出すために使う。
        .plugin(tauri_plugin_http::init())
        // 選んだ保存先を、次回の起動後も読み書きできるようにする。fsプラグインより後に登録する。
        .plugin(tauri_plugin_persisted_scope::init())
        .run(tauri::generate_context!())
        .expect("failed to run Pixel Studio");
}
