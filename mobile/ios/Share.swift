import UIKit
import UniformTypeIdentifiers

final class ShareController: CheckerController {
    override func viewDidLoad() {
        super.viewDidLoad()
        additionalSafeAreaInsets.top = 46
        let done = UIButton(type: .system)
        done.setTitle("Done", for: .normal)
        done.addTarget(self, action: #selector(close), for: .touchUpInside)
        view.addSubview(done)
        done.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            done.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -18),
            done.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: -4)
        ])
        let share = extensionContext?.inputItems.first as? NSExtensionItem
        guard let item = share?.attachments?.first else {
            accept(["text": share?.attributedContentText?.string ?? ""])
            return
        }
        let unsupported = ["error": "Share one text, link or supported media file up to 8 MB."]
        let send: ([String: String]) -> Void = { [weak self] data in
            DispatchQueue.main.async { self?.accept(data) }
        }
        if item.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
            item.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { value, _ in
                guard let url = value as? URL, ["https", "http"].contains(url.scheme ?? "") else {
                    send(unsupported); return
                }
                send(["text": url.absoluteString])
            }
        } else if item.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
            item.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { value, _ in
                guard let text = value as? String, text.utf16.count <= 10000 else { send(unsupported); return }
                send(["text": text])
            }
        } else if let type = item.registeredTypeIdentifiers.compactMap({ UTType($0) }).first(where: {
            $0.conforms(to: .image) || $0.conforms(to: .movie) || $0.conforms(to: .audio)
        }), let mime = type.preferredMIMEType {
            item.loadFileRepresentation(forTypeIdentifier: type.identifier) { url, _ in
                guard let url, let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
                      size <= 8388608, let data = try? Data(contentsOf: url), data.count <= 8388608
                else { send(unsupported); return }
                send(["mime": mime, "bytes": data.base64EncodedString()])
            }
        } else { send(unsupported) }
    }

    @objc private func close() {
        extensionContext?.completeRequest(returningItems: nil)
    }
}
