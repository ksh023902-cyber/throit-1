"""Supabase 인증 메일 템플릿을 만들어요. 계정의 user_metadata.language로 언어를 고르고,
언어가 없는 기존 계정은 한국어, 목록에 없는 언어는 영어로 보내요.
실행: python3 scripts/email-templates.py → supabase/email-templates/*.html, subjects.txt"""
import json, os

KINDS = ['confirmation', 'recovery', 'email_change', 'magic_link']
FILES = {'confirmation': 'confirm-signup', 'recovery': 'reset-password', 'email_change': 'change-email', 'magic_link': 'magic-link'}
NAMES = {'confirmation': 'Confirm signup', 'recovery': 'Reset password', 'email_change': 'Change email address', 'magic_link': 'Magic link'}

# 언어마다: 종류별 (제목, 메일 제목, 본문, 버튼), 무시 안내, 비밀번호 유지 안내
T = {
 'ko': dict(confirmation=('가입을 마무리해 주세요', '이메일 인증을 완료해 주세요', '아래 버튼을 누르면 throit 가입이 끝나요.', '이메일 인증하기'),
            recovery=('비밀번호 재설정', '비밀번호 재설정', '아래 버튼을 눌러 새 비밀번호를 정해 주세요.', '비밀번호 재설정하기'),
            email_change=('이메일 변경 확인', '이메일 변경 확인', '아래 버튼을 누르면 새 이메일 주소로 바뀌어요.', '이메일 변경하기'),
            magic_link=('throit 로그인', '로그인 링크', '아래 버튼을 누르면 바로 로그인돼요.', '로그인하기'),
            ignore='요청하지 않았다면 이 메일은 무시해 주세요.', keep='비밀번호는 바뀌지 않아요.'),
 'en': dict(confirmation=('Finish signing up', 'Verify your email', 'Tap the button below to complete your throit sign-up.', 'Verify email'),
            recovery=('Reset your password', 'Reset your password', 'Tap the button below to set a new password.', 'Reset password'),
            email_change=('Confirm email change', 'Confirm email change', 'Tap the button below to confirm your new email address.', 'Change email'),
            magic_link=('Log in to throit', 'Your login link', 'Tap the button below to log in.', 'Log in'),
            ignore="If you didn't request this, you can ignore this email.", keep="Your password won't change."),
 'ja': dict(confirmation=('登録を完了してください', 'メールアドレスの認証', '下のボタンを押すとthroitの登録が完了します。', 'メールを認証する'),
            recovery=('パスワードの再設定', 'パスワードの再設定', '下のボタンを押して新しいパスワードを設定してください。', 'パスワードを再設定する'),
            email_change=('メールアドレス変更の確認', 'メールアドレス変更の確認', '下のボタンを押して新しいメールアドレスを確認してください。', 'メールアドレスを変更する'),
            magic_link=('throitにログイン', 'ログインリンク', '下のボタンを押すとログインできます。', 'ログインする'),
            ignore='心当たりがない場合は、このメールを無視してください。', keep='パスワードは変更されません。'),
 'zh-Hans': dict(confirmation=('完成注册', '验证你的邮箱', '点击下方按钮即可完成 throit 注册。', '验证邮箱'),
            recovery=('重置密码', '重置密码', '点击下方按钮设置新密码。', '重置密码'),
            email_change=('确认更改邮箱', '确认更改邮箱', '点击下方按钮确认新的邮箱地址。', '更改邮箱'),
            magic_link=('登录 throit', '登录链接', '点击下方按钮即可登录。', '登录'),
            ignore='如果这不是你本人的操作，请忽略此邮件。', keep='你的密码不会更改。'),
 'zh-Hant': dict(confirmation=('完成註冊', '驗證你的電子郵件', '點擊下方按鈕即可完成 throit 註冊。', '驗證電子郵件'),
            recovery=('重設密碼', '重設密碼', '點擊下方按鈕設定新密碼。', '重設密碼'),
            email_change=('確認變更電子郵件', '確認變更電子郵件', '點擊下方按鈕確認新的電子郵件地址。', '變更電子郵件'),
            magic_link=('登入 throit', '登入連結', '點擊下方按鈕即可登入。', '登入'),
            ignore='如果這不是你本人的操作，請忽略此郵件。', keep='你的密碼不會變更。'),
 'es': dict(confirmation=('Completa tu registro', 'Verifica tu correo', 'Toca el botón de abajo para completar tu registro en throit.', 'Verificar correo'),
            recovery=('Restablece tu contraseña', 'Restablece tu contraseña', 'Toca el botón de abajo para crear una nueva contraseña.', 'Restablecer contraseña'),
            email_change=('Confirma el cambio de correo', 'Confirma el cambio de correo', 'Toca el botón de abajo para confirmar tu nueva dirección de correo.', 'Cambiar correo'),
            magic_link=('Inicia sesión en throit', 'Tu enlace de inicio de sesión', 'Toca el botón de abajo para iniciar sesión.', 'Iniciar sesión'),
            ignore='Si no lo solicitaste, ignora este correo.', keep='Tu contraseña no cambiará.'),
 'fr': dict(confirmation=('Finalisez votre inscription', 'Vérifiez votre e-mail', 'Appuyez sur le bouton ci-dessous pour terminer votre inscription à throit.', "Vérifier l'e-mail"),
            recovery=('Réinitialisez votre mot de passe', 'Réinitialisez votre mot de passe', 'Appuyez sur le bouton ci-dessous pour choisir un nouveau mot de passe.', 'Réinitialiser le mot de passe'),
            email_change=("Confirmez le changement d'e-mail", "Confirmez le changement d'e-mail", 'Appuyez sur le bouton ci-dessous pour confirmer votre nouvelle adresse e-mail.', "Changer d'e-mail"),
            magic_link=('Connectez-vous à throit', 'Votre lien de connexion', 'Appuyez sur le bouton ci-dessous pour vous connecter.', 'Se connecter'),
            ignore="Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.", keep='Votre mot de passe ne sera pas modifié.'),
 'de': dict(confirmation=('Schließe deine Registrierung ab', 'Bestätige deine E-Mail', 'Tippe auf die Schaltfläche unten, um deine Registrierung bei throit abzuschließen.', 'E-Mail bestätigen'),
            recovery=('Passwort zurücksetzen', 'Passwort zurücksetzen', 'Tippe auf die Schaltfläche unten, um ein neues Passwort festzulegen.', 'Passwort zurücksetzen'),
            email_change=('E-Mail-Änderung bestätigen', 'E-Mail-Änderung bestätigen', 'Tippe auf die Schaltfläche unten, um deine neue E-Mail-Adresse zu bestätigen.', 'E-Mail ändern'),
            magic_link=('Bei throit anmelden', 'Dein Anmeldelink', 'Tippe auf die Schaltfläche unten, um dich anzumelden.', 'Anmelden'),
            ignore='Falls du das nicht angefordert hast, ignoriere diese E-Mail.', keep='Dein Passwort bleibt unverändert.'),
 'it': dict(confirmation=('Completa la registrazione', 'Verifica la tua email', 'Tocca il pulsante qui sotto per completare la registrazione a throit.', 'Verifica email'),
            recovery=('Reimposta la password', 'Reimposta la password', 'Tocca il pulsante qui sotto per impostare una nuova password.', 'Reimposta password'),
            email_change=('Conferma il cambio di email', 'Conferma il cambio di email', 'Tocca il pulsante qui sotto per confermare il tuo nuovo indirizzo email.', 'Cambia email'),
            magic_link=('Accedi a throit', 'Il tuo link di accesso', 'Tocca il pulsante qui sotto per accedere.', 'Accedi'),
            ignore="Se non l'hai richiesto tu, ignora questa email.", keep='La tua password non verrà modificata.'),
 'pt': dict(confirmation=('Conclua seu cadastro', 'Verifique seu e-mail', 'Toque no botão abaixo para concluir seu cadastro no throit.', 'Verificar e-mail'),
            recovery=('Redefina sua senha', 'Redefina sua senha', 'Toque no botão abaixo para criar uma nova senha.', 'Redefinir senha'),
            email_change=('Confirme a alteração de e-mail', 'Confirme a alteração de e-mail', 'Toque no botão abaixo para confirmar seu novo endereço de e-mail.', 'Alterar e-mail'),
            magic_link=('Entre no throit', 'Seu link de acesso', 'Toque no botão abaixo para entrar.', 'Entrar'),
            ignore='Se você não fez esta solicitação, ignore este e-mail.', keep='Sua senha não será alterada.'),
 'ru': dict(confirmation=('Завершите регистрацию', 'Подтвердите почту', 'Нажмите кнопку ниже, чтобы завершить регистрацию в throit.', 'Подтвердить почту'),
            recovery=('Сброс пароля', 'Сброс пароля', 'Нажмите кнопку ниже, чтобы задать новый пароль.', 'Сбросить пароль'),
            email_change=('Подтвердите смену почты', 'Подтвердите смену почты', 'Нажмите кнопку ниже, чтобы подтвердить новый адрес почты.', 'Сменить почту'),
            magic_link=('Вход в throit', 'Ссылка для входа', 'Нажмите кнопку ниже, чтобы войти.', 'Войти'),
            ignore='Если вы этого не запрашивали, просто проигнорируйте это письмо.', keep='Ваш пароль не изменится.'),
 'id': dict(confirmation=('Selesaikan pendaftaran', 'Verifikasi email Anda', 'Ketuk tombol di bawah untuk menyelesaikan pendaftaran throit.', 'Verifikasi email'),
            recovery=('Atur ulang kata sandi', 'Atur ulang kata sandi', 'Ketuk tombol di bawah untuk membuat kata sandi baru.', 'Atur ulang kata sandi'),
            email_change=('Konfirmasi perubahan email', 'Konfirmasi perubahan email', 'Ketuk tombol di bawah untuk mengonfirmasi alamat email baru Anda.', 'Ubah email'),
            magic_link=('Masuk ke throit', 'Tautan masuk Anda', 'Ketuk tombol di bawah untuk masuk.', 'Masuk'),
            ignore='Jika Anda tidak memintanya, abaikan email ini.', keep='Kata sandi Anda tidak akan berubah.'),
 'vi': dict(confirmation=('Hoàn tất đăng ký', 'Xác minh email của bạn', 'Nhấn nút bên dưới để hoàn tất đăng ký throit.', 'Xác minh email'),
            recovery=('Đặt lại mật khẩu', 'Đặt lại mật khẩu', 'Nhấn nút bên dưới để tạo mật khẩu mới.', 'Đặt lại mật khẩu'),
            email_change=('Xác nhận đổi email', 'Xác nhận đổi email', 'Nhấn nút bên dưới để xác nhận địa chỉ email mới.', 'Đổi email'),
            magic_link=('Đăng nhập throit', 'Liên kết đăng nhập', 'Nhấn nút bên dưới để đăng nhập.', 'Đăng nhập'),
            ignore='Nếu bạn không yêu cầu điều này, hãy bỏ qua email này.', keep='Mật khẩu của bạn sẽ không thay đổi.'),
 'th': dict(confirmation=('ยืนยันการสมัครให้เสร็จสิ้น', 'ยืนยันอีเมลของคุณ', 'แตะปุ่มด้านล่างเพื่อสมัคร throit ให้เสร็จสิ้น', 'ยืนยันอีเมล'),
            recovery=('รีเซ็ตรหัสผ่าน', 'รีเซ็ตรหัสผ่าน', 'แตะปุ่มด้านล่างเพื่อตั้งรหัสผ่านใหม่', 'รีเซ็ตรหัสผ่าน'),
            email_change=('ยืนยันการเปลี่ยนอีเมล', 'ยืนยันการเปลี่ยนอีเมล', 'แตะปุ่มด้านล่างเพื่อยืนยันที่อยู่อีเมลใหม่', 'เปลี่ยนอีเมล'),
            magic_link=('เข้าสู่ระบบ throit', 'ลิงก์เข้าสู่ระบบ', 'แตะปุ่มด้านล่างเพื่อเข้าสู่ระบบ', 'เข้าสู่ระบบ'),
            ignore='หากคุณไม่ได้ส่งคำขอนี้ โปรดเพิกเฉยต่ออีเมลนี้', keep='รหัสผ่านของคุณจะไม่เปลี่ยนแปลง'),
 'hi': dict(confirmation=('अपना साइन-अप पूरा करें', 'अपना ईमेल सत्यापित करें', 'throit पर साइन-अप पूरा करने के लिए नीचे दिया बटन दबाएँ।', 'ईमेल सत्यापित करें'),
            recovery=('पासवर्ड रीसेट करें', 'पासवर्ड रीसेट करें', 'नया पासवर्ड सेट करने के लिए नीचे दिया बटन दबाएँ।', 'पासवर्ड रीसेट करें'),
            email_change=('ईमेल बदलने की पुष्टि करें', 'ईमेल बदलने की पुष्टि करें', 'अपने नए ईमेल पते की पुष्टि करने के लिए नीचे दिया बटन दबाएँ।', 'ईमेल बदलें'),
            magic_link=('throit में लॉग इन करें', 'आपका लॉग इन लिंक', 'लॉग इन करने के लिए नीचे दिया बटन दबाएँ।', 'लॉग इन करें'),
            ignore='अगर आपने यह अनुरोध नहीं किया है, तो इस ईमेल को अनदेखा करें।', keep='आपका पासवर्ड नहीं बदलेगा।'),
 'ar': dict(confirmation=('أكمل تسجيلك', 'تأكيد بريدك الإلكتروني', 'اضغط على الزر أدناه لإكمال تسجيلك في throit.', 'تأكيد البريد الإلكتروني'),
            recovery=('إعادة تعيين كلمة المرور', 'إعادة تعيين كلمة المرور', 'اضغط على الزر أدناه لتعيين كلمة مرور جديدة.', 'إعادة تعيين كلمة المرور'),
            email_change=('تأكيد تغيير البريد الإلكتروني', 'تأكيد تغيير البريد الإلكتروني', 'اضغط على الزر أدناه لتأكيد عنوان بريدك الإلكتروني الجديد.', 'تغيير البريد الإلكتروني'),
            magic_link=('تسجيل الدخول إلى throit', 'رابط تسجيل الدخول', 'اضغط على الزر أدناه لتسجيل الدخول.', 'تسجيل الدخول'),
            ignore='إذا لم تطلب ذلك، فتجاهل هذه الرسالة.', keep='لن تتغير كلمة المرور الخاصة بك.'),
 'tr': dict(confirmation=('Kaydını tamamla', 'E-postanı doğrula', 'throit kaydını tamamlamak için aşağıdaki düğmeye dokun.', 'E-postayı doğrula'),
            recovery=('Şifreni sıfırla', 'Şifreni sıfırla', 'Yeni bir şifre belirlemek için aşağıdaki düğmeye dokun.', 'Şifreyi sıfırla'),
            email_change=('E-posta değişikliğini onayla', 'E-posta değişikliğini onayla', 'Yeni e-posta adresini onaylamak için aşağıdaki düğmeye dokun.', 'E-postayı değiştir'),
            magic_link=("throit'e giriş yap", 'Giriş bağlantın', 'Giriş yapmak için aşağıdaki düğmeye dokun.', 'Giriş yap'),
            ignore='Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.', keep='Şifren değişmeyecek.'),
}
RTL = {'ar'}
DEFAULT_EMPTY, DEFAULT_OTHER = 'ko', 'en'

q = json.dumps  # Go 문자열 리터럴로 쓸 수 있는 큰따옴표 문자열

def strings(kind, lang):
    title, subject, body, button = T[lang][kind]
    foot = T[lang]['ignore'] + (' ' + T[lang]['keep'] if kind == 'recovery' else '')
    return dict(title=title, subject='[throit] ' + subject, body=body, button=button, foot=foot, dir='rtl' if lang in RTL else 'ltr')

def pick(kind, keys):
    """$l(언어) 값에 따라 변수를 정해요. 빈 값은 한국어, 목록에 없는 값은 영어."""
    head = '{{ $l := "" }}{{ with .Data }}{{ with .language }}{{ $l = printf "%v" . }}{{ end }}{{ end }}'
    d = strings(kind, DEFAULT_OTHER)
    out = head + ''.join('{{ $%s := %s }}' % (k, q(d[k], ensure_ascii=False)) for k in keys)
    langs = [DEFAULT_EMPTY] + [l for l in T if l not in (DEFAULT_EMPTY, DEFAULT_OTHER)]
    for i, lang in enumerate(langs):
        cond = 'eq $l ""' if lang == DEFAULT_EMPTY else 'eq $l %s' % q(lang)
        if lang == DEFAULT_EMPTY: cond = 'or (eq $l "") (eq $l "ko")'
        d = strings(kind, lang)
        out += '{{ %s %s }}' % ('if' if i == 0 else 'else if', cond)
        out += ''.join('{{ $%s = %s }}' % (k, q(d[k], ensure_ascii=False)) for k in keys)
    return out + '{{ end }}'

SUBJECT_LANGS = ['ja', 'zh-Hans']  # Supabase 제목 칸은 255자까지라 한국어·일본어·중국어(간체)만 나누고 나머지는 영어

def subject(kind):
    """제목 줄. 본문과 같은 규칙(빈 값은 한국어, 목록 밖은 영어)이지만 255자 제한 때문에 언어를 줄였어요."""
    s = '{{$l:=print (index .Data "language")}}{{if eq $l "ko" "" "<nil>" "<no value>"}}' + strings(kind, 'ko')['subject']
    for lang in SUBJECT_LANGS:
        s += '{{else if eq $l "%s"}}%s' % (lang, strings(kind, lang)['subject'])
    s += '{{else}}%s{{end}}' % strings(kind, 'en')['subject']
    assert len(s) <= 250, (kind, len(s))
    return s

BODY = '''<!DOCTYPE html>
<html dir="{{ $dir }}"><body style="margin:0;padding:0;background:#efefeb;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efefeb;padding:40px 16px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans',sans-serif;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="{{ $dir }}" style="max-width:440px;background:#ffffff;border-radius:16px;padding:40px 32px;">
<tr><td style="font-size:22px;font-weight:700;color:#252523;letter-spacing:-0.5px;padding-bottom:28px;">throit</td></tr>
<tr><td style="font-size:17px;font-weight:600;color:#252523;padding-bottom:12px;">{{ $title }}</td></tr>
<tr><td style="font-size:14px;line-height:1.6;color:#2c2c29;padding-bottom:28px;">{{ $body }}</td></tr>
<tr><td><a href="@LINK@" style="display:inline-block;background:#252523;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 28px;border-radius:999px;">{{ $button }}</a></td></tr>
<tr><td style="font-size:12px;line-height:1.6;color:#8a8a85;padding-top:28px;">{{ $foot }}</td></tr>
</table></td></tr></table></body></html>
'''

# 재설정 링크는 요청한 브라우저가 아니어도(앱에서 요청하고 Safari에서 눌러도) 열리도록 토큰을 사이트에 바로 넘겨요.
LINK = {'recovery': '{{ .SiteURL }}/?token_hash={{ .TokenHash }}&type=recovery'}

def main():
    root = os.path.join(os.path.dirname(__file__), '..', 'supabase', 'email-templates')
    os.makedirs(root, exist_ok=True)
    subjects = []
    for kind in KINDS:
        with open(os.path.join(root, FILES[kind] + '.html'), 'w', encoding='utf-8') as f:
            f.write(pick(kind, ['title', 'body', 'button', 'foot', 'dir']) + '\n' + BODY.replace('@LINK@', LINK.get(kind, '{{ .ConfirmationURL }}')))
        subjects.append('%s:\n%s\n' % (NAMES[kind], subject(kind)))
    with open(os.path.join(root, 'subjects.txt'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(subjects))

if __name__ == '__main__':
    main()
