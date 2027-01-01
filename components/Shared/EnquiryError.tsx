import React from 'react';

/** Shown under a form when it could not be sent. */
export default function EnquiryError({ message, whatsapp }: { message: string; whatsapp: string }) {
  return (
    <div role="alert" style={{ marginTop: 14, background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 12, padding: 14 }}>
      <p style={{ fontSize: 13.5, color: '#7C2D12', lineHeight: 1.5, margin: 0 }}>{message}</p>
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'block', textAlign: 'center', background: '#128C4A', color: '#FFFFFF', fontWeight: 800, fontSize: 14.5, padding: '13px 16px', borderRadius: 12, textDecoration: 'none', marginTop: 12 }}
        >
          Send on WhatsApp
        </a>
      )}
    </div>
  );
}
