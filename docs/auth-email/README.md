# 인증 메일을 throit 이름으로 보내기

가입 확인·비밀번호 재설정 메일을 `throit <noreply@throit.com>`으로 보내요. 이 저장소는 공개라서 API 키, 비밀번호, 이메일 주소(개인), 화면 캡처는 여기에 올리지 않아요.

## 1. Resend에 도메인 추가
resend.com → Domains → Add Domain. Domain은 `throit.com`, Region은 **Tokyo (ap-northeast-1)**.

## 2. GoDaddy DNS에 레코드 추가
dcc.godaddy.com → throit.com → DNS → Add New Record. **값은 Resend 화면에 나온 것을 그대로 써요.** 아래는 보통 나오는 모양이에요. Name에는 `.throit.com`을 빼고 적어요.

| Type | Name | Value |
|---|---|---|
| TXT | `resend._domainkey` | Resend 화면의 긴 값 |
| MX | `send` | `feedback-smtp.ap-northeast-1.amazonses.com` (Priority 10) |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` |
| TXT | `_dmarc` | `v=DMARC1; p=none;` (이미 있으면 그대로 두고 건너뛰기) |

**추가만 해요.** 기존 레코드는 지우거나 고치지 않아요. 특히 `@`의 MX·TXT(ImprovMX, support@throit.com 수신)와 웹사이트용 A·CNAME은 그대로 둬요. 같은 이름의 레코드가 이미 있으면 멈추고 물어봐요.

그다음 Resend에서 Verify를 눌러요. **Verified가 된 뒤에** 4번으로 가요. 먼저 연결하면 가입 메일이 안 나가요.

## 3. 발송 전용 키 만들기
resend.com/api-keys → Create API key. Permission은 **Sending access**, Domain은 `throit.com`. 키는 Supabase의 Password 칸에만 넣고 다른 곳에 적지 않아요.

## 4. Supabase SMTP
throit 프로젝트 → Authentication → Emails → SMTP Settings → Enable Custom SMTP

| 칸 | 값 |
|---|---|
| Sender email | `noreply@throit.com` |
| Sender name | `throit` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | 3번에서 만든 키 |

문제가 생기면 Enable Custom SMTP를 꺼서 기본 발송으로 되돌려요.

## 5. 메일 템플릿
같은 화면의 Templates 탭에서 Subject와 Body(Source)를 바꿔요. `{{ .ConfirmationURL }}` 같은 부분은 그대로 둬요.

| 템플릿 | Subject | Body |
|---|---|---|
| Confirm signup | `[throit] 이메일 인증을 완료해 주세요` | `confirm-signup.html` |
| Reset password | `[throit] 비밀번호 재설정` | `reset-password.html` |
| Change email address | `[throit] 이메일 변경 확인` | `change-email.html` |
| Magic link | `[throit] 로그인 링크` | `magic-link.html` |

## 6. 확인
- throit.com에서 세현님이 쓸 수 있는 새 이메일로 가입하고, 보낸 사람이 `throit <noreply@throit.com>`인지, 버튼을 누르면 가입이 끝나는지 봐요.
- 비밀번호 찾기 메일도 한 번 확인해요.
- support@throit.com으로 보낸 메일이 여전히 도착하는지 봐요.
