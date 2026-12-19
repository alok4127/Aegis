import SwiftUI
import WebKit

@main
struct AegisApp: App {
    var body: some Scene { WindowGroup { AegisView() } }
}

struct AegisView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CheckerController {
        let checker = CheckerController()
        checker.openExternal = { url in UIApplication.shared.open(url) }
        return checker
    }
    func updateUIViewController(_ uiViewController: CheckerController, context: Context) {}
}
