import WebKit
import UIKit

class CheckerController: UIViewController, WKNavigationDelegate {
    private let web = WKWebView()
    var openExternal: ((URL) -> Void)?
    private var ready = false
    private var payload: [String: String]?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        web.navigationDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        ])
        guard let url = Bundle.main.url(forResource: "Aegis", withExtension: "html") else { return }
        web.loadFileURL(url, allowingReadAccessTo: url)
    }

    func accept(_ data: [String: String]) {
        payload = data
        deliver()
    }

    private func deliver() {
        guard ready, let payload else { return }
        self.payload = nil
        web.callAsyncJavaScript("for(let i=0;i<40&&!window.aegisShare;i++)await new Promise(r=>setTimeout(r,100));window.aegisShare(item)", arguments: ["item": payload],
                                 in: nil, in: .page, completionHandler: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        deliver()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL && url.lastPathComponent == "Aegis.html" { decisionHandler(.allow); return }
        if action.navigationType == .linkActivated,
           (url.absoluteString == "tel:1930" || (url.scheme == "https" &&
             ["cert.pl", "cybercrime.gov.in", "consumer.ftc.gov"].contains(url.host ?? ""))) {
            openExternal?(url)
        }
        decisionHandler(.cancel)
    }
}
