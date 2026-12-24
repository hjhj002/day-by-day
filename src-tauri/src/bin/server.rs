#[tokio::main]
async fn main() {
    if let Err(error) = day_by_day_lib::server::serve().await {
        eprintln!("Day by Day server failed: {error}");
        std::process::exit(1);
    }
}
