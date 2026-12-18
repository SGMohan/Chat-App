// QuickChat Email Templates — styled to match QuickChat's dark glassmorphic violet aesthetic
// Uses table-based layouts & inline CSS for reliable rendering across Gmail, Outlook & mobile clients.

const BG_OUTER = "#0f0c1d";
const CARD_BG = "#1b1630";
const CARD_BORDER = "#3b3556";
const PANEL_BG = "#251f40";
const PANEL_BORDER = "#3d3560";
const ACCENT_PURPLE = "#a855f7";
const ACCENT_VIOLET = "#7c3aed";
const TEXT_PRIMARY = "#ffffff";
const TEXT_SECONDARY = "#c4c0d4";
const TEXT_MUTED = "#8e89a6";

const escapeHtml = (value) => {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const getFrontendBaseUrl = () => {
  const url = (process.env.FRONTEND_URL || "http://localhost:5173").trim();
  return url.replace(/^["']|["']$/g, "").replace(/\/+$/, "");
};

const lockBadgeMarkup = `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto;">
    <tr>
      <td align="center" valign="middle" width="92" height="92"
          style="width: 92px; height: 92px; border-radius: 999px; background-color: #282142; border: 1px solid #4c3f7a;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
          <tr>
            <td align="center" style="padding-bottom: 0;">
              <div style="width: 22px; height: 15px; border: 3px solid ${ACCENT_PURPLE}; border-bottom: 0; border-radius: 14px 14px 0 0; font-size: 0; line-height: 0;">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td align="center" valign="middle" width="42" height="32"
                style="width: 42px; height: 32px; border: 3px solid ${ACCENT_PURPLE}; border-radius: 7px; background-color: #1b1630;">
              <div style="width: 6px; height: 6px; border-radius: 999px; background-color: #c4b5fd; margin: 0 auto 2px auto; font-size: 0; line-height: 0;">&nbsp;</div>
              <div style="width: 2.5px; height: 6px; background-color: #c4b5fd; margin: 0 auto; border-radius: 2px; font-size: 0; line-height: 0;">&nbsp;</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
`;

const renderDetailRows = (rows = []) => {
  const validRows = rows.filter(
    (row) => row && row.value !== undefined && row.value !== null && row.value !== ""
  );
  if (!validRows.length) return "";

  const rendered = validRows
    .map(
      (row, index) => `
        <tr>
          <td style="padding: 11px 16px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; color: ${TEXT_MUTED}; ${
            index < validRows.length - 1 ? `border-bottom: 1px solid ${PANEL_BORDER};` : ""
          } text-align: left;">
            ${escapeHtml(row.label)}
          </td>
          <td style="padding: 11px 16px; font-family: Arial, Helvetica, sans-serif; font-size: 13px; font-weight: 600; color: ${TEXT_PRIMARY}; ${
            index < validRows.length - 1 ? `border-bottom: 1px solid ${PANEL_BORDER};` : ""
          } text-align: right; word-break: break-word;">
            ${escapeHtml(row.value)}
          </td>
        </tr>
      `
    )
    .join("");

  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
           style="max-width: 440px; margin: 26px auto 0 auto; background-color: ${PANEL_BG}; border: 1px solid ${PANEL_BORDER}; border-radius: 10px; border-collapse: separate; border-spacing: 0;">
      ${rendered}
    </table>
  `;
};

const forgotPasswordTemplate = ({
  name,
  email,
  resetUrl,
  requestTime,
  expiryTime,
}) => {
  const baseUrl = getFrontendBaseUrl();
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Password - QuickChat</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${BG_OUTER}; font-family: Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent;">
    Reset your QuickChat password. This link expires in 15 minutes.
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: ${BG_OUTER}; width: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px;">
        <!-- Brand Header -->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 560px;">
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <a href="${baseUrl}" style="text-decoration: none; display: inline-block;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
                  <tr>
                    <td align="center" valign="middle" width="38" height="38"
                        style="width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, #c084fc, #7c3aed); background-color: ${ACCENT_VIOLET}; font-family: Arial, Helvetica, sans-serif; font-size: 20px; font-weight: 700; color: #ffffff;">
                      Q
                    </td>
                    <td style="padding-left: 10px; font-family: Arial, Helvetica, sans-serif; font-size: 24px; font-weight: 600; letter-spacing: 0.5px; color: ${TEXT_PRIMARY};">
                      Quick<span style="color: #c084fc;">Chat</span>
                    </td>
                  </tr>
                </table>
              </a>
            </td>
          </tr>
        </table>

        <!-- Main Glass Card -->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
               style="max-width: 560px; background-color: ${CARD_BG}; border: 1px solid ${CARD_BORDER}; border-radius: 16px; overflow: hidden;">
          <!-- Top Accent Bar -->
          <tr>
            <td height="4" style="height: 4px; background: linear-gradient(90deg, #c084fc, #7c3aed); background-color: ${ACCENT_VIOLET}; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <tr>
            <td align="center" style="padding: 40px 32px 44px 32px;">
              ${lockBadgeMarkup}

              <h1 style="margin: 26px 0 0 0; font-family: Arial, Helvetica, sans-serif; font-size: 24px; font-weight: 600; color: ${TEXT_PRIMARY}; line-height: 1.3;">
                Reset Your Password
              </h1>

              <!-- Short Accent Divider -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 14px auto 18px auto;">
                <tr>
                  <td width="44" height="2" style="width: 44px; height: 2px; background-color: ${ACCENT_PURPLE}; border-radius: 999px; font-size: 0; line-height: 0;">&nbsp;</td>
                </tr>
              </table>

              <p style="margin: 0 auto; max-width: 430px; font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.7; color: ${TEXT_SECONDARY};">
                Hi ${safeName}, we received a request to reset the password for your <strong style="color: ${TEXT_PRIMARY};">QuickChat</strong> account. Click the button below to choose a new password.
              </p>

              ${renderDetailRows([
                { label: "Account Email", value: email },
                { label: "Requested At", value: requestTime },
                { label: "Link Expires", value: expiryTime },
              ])}

              <!-- CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 30px auto 0 auto;">
                <tr>
                  <td align="center" bgcolor="${ACCENT_VIOLET}"
                      style="background: linear-gradient(90deg, #c084fc, #7c3aed); background-color: ${ACCENT_VIOLET}; border-radius: 8px;">
                    <a href="${safeUrl}"
                       style="display: inline-block; padding: 14px 36px; font-family: Arial, Helvetica, sans-serif; font-size: 14px; font-weight: 600; letter-spacing: 0.3px; color: #ffffff; text-decoration: none;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Fallback Link -->
              <p style="margin: 26px auto 0 auto; max-width: 440px; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.6; color: ${TEXT_MUTED}; word-break: break-all;">
                If the button doesn&rsquo;t work, copy and paste this link into your browser:<br />
                <a href="${safeUrl}" style="color: #c084fc; text-decoration: underline;">${safeUrl}</a>
              </p>

              <!-- Security Note -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
                     style="max-width: 440px; margin: 22px auto 0 auto; background-color: rgba(124, 58, 237, 0.12); border: 1px solid #4c3f7a; border-radius: 8px;">
                <tr>
                  <td style="padding: 12px 14px; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.6; color: ${TEXT_SECONDARY}; text-align: center;">
                    This link expires in <strong style="color: #ffffff;">15 minutes</strong>. If you didn&rsquo;t request a password reset, you can safely ignore this email &mdash; your password will stay unchanged.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 560px;">
          <tr>
            <td align="center" style="padding: 24px 16px 0 16px;">
              <p style="margin: 0 0 8px 0; font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: ${TEXT_MUTED};">
                <a href="${baseUrl}/login" style="color: #c084fc; text-decoration: none;">Login to QuickChat</a>
                &nbsp;|&nbsp;
                <a href="${baseUrl}/forgot-password" style="color: #c084fc; text-decoration: none;">Request New Link</a>
              </p>
              <p style="margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #6e6985;">
                &copy; ${year} QuickChat &nbsp;|&nbsp; Chat anytime, anywhere.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

module.exports = {
  forgotPasswordTemplate,
};
