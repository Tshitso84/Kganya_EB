import { authFetch } from './firebase';

export type WhatsAppNotificationType =
  | 'session_reminder'
  | 'session_confirmation'
  | 'session_completed';

interface SendNotificationInput {
  to: string;
  type: WhatsAppNotificationType;
  subject: string;
  date?: string;
  time?: string;
  hours?: number;
}

class WhatsAppClientService {
  async isConfigured(): Promise<boolean> {
    try {
      const res = await authFetch('/api/notifications/whatsapp/status');
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data?.configured);
    } catch {
      return false;
    }
  }

  private async send(payload: SendNotificationInput) {
    const res = await authFetch('/api/notifications/whatsapp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error || 'Could not send WhatsApp notification.');
    }
    return res.json();
  }

  async sendSessionReminder(to: string, subject: string, date: string, time: string) {
    return this.send({ to, type: 'session_reminder', subject, date, time });
  }

  async sendSessionConfirmation(to: string, subject: string, date: string, time: string) {
    return this.send({ to, type: 'session_confirmation', subject, date, time });
  }

  async sendSessionCompleted(to: string, subject: string, hours: number) {
    return this.send({ to, type: 'session_completed', subject, hours });
  }
}

export const whatsappService = new WhatsAppClientService();

export function useWhatsApp() {
  return {
    isConfigured: whatsappService.isConfigured.bind(whatsappService),
    sendReminder: whatsappService.sendSessionReminder.bind(whatsappService),
    sendConfirmation: whatsappService.sendSessionConfirmation.bind(whatsappService),
    sendCompleted: whatsappService.sendSessionCompleted.bind(whatsappService),
  };
}