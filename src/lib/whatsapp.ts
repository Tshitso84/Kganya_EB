export type WhatsAppNotificationType =
  | 'session_reminder'
  | 'session_confirmation'
  | 'session_completed';

class WhatsAppClientService {
  async isConfigured(): Promise<boolean> {
    return false;
  }

  async sendSessionReminder(
    _to: string,
    _subject: string,
    _date: string,
    _time: string,
  ): Promise<never> {
    throw new Error('WhatsApp notifications are not configured in this deployment.');
  }

  async sendSessionConfirmation(
    _to: string,
    _subject: string,
    _date: string,
    _time: string,
  ): Promise<never> {
    throw new Error('WhatsApp notifications are not configured in this deployment.');
  }

  async sendSessionCompleted(_to: string, _subject: string, _hours: number): Promise<never> {
    throw new Error('WhatsApp notifications are not configured in this deployment.');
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