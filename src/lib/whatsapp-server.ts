interface WhatsAppPayload {
  to: string;
  type: 'session_reminder' | 'session_confirmation' | 'session_completed';
  subject: string;
  date?: string;
  time?: string;
  hours?: number;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env['WHATSAPP_PHONE_NUMBER_ID'] && process.env['WHATSAPP_ACCESS_TOKEN'],
  );
}

export async function sendWhatsAppNotification(payload: WhatsAppPayload) {
  const phoneNumberId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const accessToken = process.env['WHATSAPP_ACCESS_TOKEN'];

  if (!phoneNumberId || !accessToken) {
    return {
      configured: false,
      sent: false,
      error: 'WhatsApp notifications are not yet configured on the server.',
    };
  }

  const baseUrl = `https://graph.facebook.com/v18.0/${encodeURIComponent(phoneNumberId)}/messages`;

  let messageBody: Record<string, unknown>;
  if (payload.type === 'session_confirmation') {
    messageBody = {
      messaging_product: 'whatsapp',
      to: payload.to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: `Your ${payload.subject} session is confirmed for ${payload.date ?? ''} at ${payload.time ?? ''}. Will you be attending?`,
        },
        action: {
          buttons: [
            { id: 'confirm_session', text: 'Confirm' },
            { id: 'decline_session', text: 'Decline' },
          ],
        },
      },
    };
  } else if (payload.type === 'session_completed') {
    messageBody = {
      messaging_product: 'whatsapp',
      to: payload.to,
      type: 'template',
      template: {
        name: 'session_completed',
        language: { code: 'en_US' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: payload.subject },
              { type: 'text', text: String(payload.hours ?? 1) },
            ],
          },
        ],
      },
    };
  } else {
    messageBody = {
      messaging_product: 'whatsapp',
      to: payload.to,
      type: 'template',
      template: {
        name: 'session_reminder',
        language: { code: 'en_US' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: payload.subject },
              { type: 'text', text: `${payload.date ?? ''} at ${payload.time ?? ''}` },
            ],
          },
        ],
      },
    };
  }

  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messageBody),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error('WhatsApp API error:', response.status, details);
    throw new Error('Failed to send WhatsApp notification.');
  }

  const result = await response.json();
  return { configured: true, sent: true, result };
}
