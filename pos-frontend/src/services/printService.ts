import { api } from './api';

export type PaperWidth = 80 | 58;

declare global {
  interface Window {
    electronAPI?: {
      printSilent: (payload: { data?: string; printerName?: string }) => Promise<{ success: boolean; error?: string }>;
    };
  }
}

/**
 * High-performance Thermal & KOT Print Service
 * Supports 1-click silent native printing in Electron Desktop wrapper
 * with automatic fallback to seamless browser print iframe for Web/Tablet.
 */
export const printService = {
  /**
   * Print Barista Kitchen Order Token (KOT)
   */
  async printKOT(orderId: string, width: PaperWidth = 80): Promise<{ success: boolean; message: string }> {
    try {
      const data = await api.getOrderKOTPrint(orderId, width);

      if (window.electronAPI) {
        // Electron Desktop: 1-Click Silent USB thermal print
        const res = await window.electronAPI.printSilent({ data: data.escposBase64 });
        if (res.success) {
          return { success: true, message: `KOT #${data.printData.dailyTokenNumber} printed silently.` };
        }
      }

      // Browser Fallback: Silent invisible iframe print
      this.printViaIframe(data.text, width);
      return { success: true, message: `KOT #${data.printData.dailyTokenNumber} sent to printer.` };
    } catch (err: any) {
      console.error('KOT Print Error:', err);
      return { success: false, message: err.message || 'KOT print failed' };
    }
  },

  /**
   * Print Customer Tax Invoice / Bill
   */
  async printReceipt(orderId: string, width: PaperWidth = 80): Promise<{ success: boolean; message: string }> {
    try {
      const data = await api.getOrderReceiptPrint(orderId, width);

      if (window.electronAPI) {
        // Electron Desktop: 1-Click Silent USB thermal print
        const res = await window.electronAPI.printSilent({ data: data.escposBase64 });
        if (res.success) {
          return { success: true, message: `Receipt ${data.printData.invoiceNumber} printed silently.` };
        }
      }

      // Browser Fallback: Silent invisible iframe print
      this.printViaIframe(data.text, width);
      return { success: true, message: `Receipt ${data.printData.invoiceNumber} sent to printer.` };
    } catch (err: any) {
      console.error('Receipt Print Error:', err);
      return { success: false, message: err.message || 'Receipt print failed' };
    }
  },

  /**
   * Helper to print pure monospace thermal receipt text inside a hidden sandbox iframe
   */
  printViaIframe(text: string, width: PaperWidth) {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const paperMm = width === 58 ? '58mm' : '80mm';

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Thermal Receipt</title>
          <style>
            @page {
              size: ${paperMm} auto;
              margin: 0;
            }
            body {
              font-family: 'Courier New', Courier, monospace;
              font-size: ${width === 58 ? '10px' : '12px'};
              line-height: 1.25;
              margin: 0;
              padding: 4px;
              color: #000;
              background: #fff;
              width: ${paperMm};
            }
            pre {
              margin: 0;
              white-space: pre-wrap;
              word-break: break-all;
              font-family: inherit;
            }
          </style>
        </head>
        <body>
          <pre>${escapeHtml(text)}</pre>
          <script>
            window.onload = function() {
              window.focus();
              window.print();
              setTimeout(function() {
                window.frameElement.remove();
              }, 1000);
            };
          </script>
        </body>
      </html>
    `);
    doc.close();
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

