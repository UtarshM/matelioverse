export type Enquiry = {
  topic: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  city?: string;
  notes: string;
};

export type EnquiryResult =
  | { ok: true; id: string }
  | { ok: false; message: string; whatsapp: string };

/** Sends an enquiry to the sales desk. If it can't be sent, returns a ready WhatsApp link so it is not lost. */
export async function sendEnquiry(e: Enquiry): Promise<EnquiryResult> {
  const text = [
    `${e.topic}`,
    `Name: ${e.name}`,
    `Mobile: ${e.phone}`,
    e.email && `Email: ${e.email}`,
    e.company && `Company: ${e.company}`,
    e.city && `City: ${e.city}`,
    e.notes,
  ]
    .filter(Boolean)
    .join('\n');
  const whatsapp = `https://wa.me/919824939888?text=${encodeURIComponent(text.slice(0, 1500))}`;
  try {
    const res = await fetch('/api/rfq', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(e),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) return { ok: true, id: data.quoteId };
    // 400 means the details need correcting, so WhatsApp would not help
    if (res.status === 400) return { ok: false, message: 'Please enter your name, a valid 10-digit mobile number and your message.', whatsapp: '' };
  } catch {
    // no connection: fall through to WhatsApp
  }
  return { ok: false, message: 'We could not send this from the website right now. Send it on WhatsApp instead. The message is already written.', whatsapp };
}
