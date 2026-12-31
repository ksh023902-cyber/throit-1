import AuthenticationServices
import Capacitor

/// 구글·애플 로그인 창을 시스템 로그인 창(ASWebAuthenticationSession)으로 열어요.
/// 로그인이 끝나거나, 창을 닫거나, 열지 못하면 반드시 한 번 답해서 앱이 '로그인 중…'에 멈추지 않아요.
@objc(AuthSessionPlugin)
class AuthSessionPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    let identifier = "AuthSessionPlugin"
    let jsName = "AuthSession"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise)
    ]
    private var session: ASWebAuthenticationSession?

    @objc func start(_ call: CAPPluginCall) {
        guard let url = call.getString("url").flatMap(URL.init(string:)), let scheme = call.getString("scheme") else {
            call.reject("Must provide url and scheme")
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let self else { return call.reject("Unable to open sign-in") }
            self.session?.cancel()
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { back, error in
                if let back {
                    call.resolve(["url": back.absoluteString])
                } else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                    call.reject("cancelled", "auth/user-cancelled")
                } else {
                    call.reject(error?.localizedDescription ?? "Unable to open sign-in", "auth/unknown")
                }
            }
            session.presentationContextProvider = self
            self.session = session
            // 열지 못하면 iOS가 위 완료 블록을 부르지 않을 수 있어서 여기서 답해요.
            if !session.start() { call.reject("Unable to open sign-in", "auth/unknown") }
        }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }
}
