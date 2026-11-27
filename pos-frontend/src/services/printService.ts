import { api } from './api';

export type PaperWidth = 80 | 58;

declare global {
  interface Window {
    electronAPI?: {
      printSilent: (payload: {
        html?: string;
        data?: string;
        width?: PaperWidth;
        printerName?: string;
      }) => Promise<{ success: boolean; error?: string }>;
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
        const res = await window.electronAPI.printSilent({
          html: buildSlipHtml(data.text, width, false),
          data: data.escposBase64,
          width,
        });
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
        const res = await window.electronAPI.printSilent({
          html: buildSlipHtml(data.text, width, false),
          data: data.escposBase64,
          width,
        });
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
   * Print Customer Receipt AND Barista KOT as two separate print jobs
   * so thermal printers auto-cut cleanly between the Customer Slip and KOT.
   */
  async printReceiptWithKOT(orderId: string, width: PaperWidth = 80): Promise<{ success: boolean; message: string }> {
    try {
      const [receiptData, kotData] = await Promise.all([
        api.getOrderReceiptPrint(orderId, width),
        api.getOrderKOTPrint(orderId, width),
      ]);

      if (window.electronAPI) {
        const res1 = await window.electronAPI.printSilent({
          html: buildSlipHtml(receiptData.text, width, false),
          data: receiptData.escposBase64,
          width,
        });
        const res2 = await window.electronAPI.printSilent({
          html: buildSlipHtml(kotData.text, width, false),
          data: kotData.escposBase64,
          width,
        });
        if (res1.success && res2.success) {
          return {
            success: true,
            message: `Receipt ${receiptData.printData.invoiceNumber} & KOT #${kotData.printData.dailyTokenNumber} printed.`,
          };
        }
      }

      // Print Receipt first, then KOT as a separate job so the thermal cutter cuts between them
      this.printViaIframe(receiptData.text, width);
      setTimeout(() => {
        this.printViaIframe(kotData.text, width);
      }, 600);

      return {
        success: true,
        message: `Receipt ${receiptData.printData.invoiceNumber} & KOT #${kotData.printData.dailyTokenNumber} sent to printer.`,
      };
    } catch (err: any) {
      console.error('Combined Print Error:', err);
      return { success: false, message: err.message || 'Combined print failed' };
    }
  },

  /**
   * Helper to print pure monospace thermal receipt text inside a hidden sandbox iframe
   */
  printViaIframe(textOrSections: string | string[], width: PaperWidth = 80) {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = width === 58 ? '58mm' : '80mm';
    iframe.style.height = 'auto';
    iframe.style.visibility = 'hidden';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(buildSlipHtml(textOrSections, width, true));
    doc.close();
  },
};

function buildSlipHtml(
  textOrSections: string | string[],
  width: PaperWidth = 80,
  autoPrint: boolean = true
): string {
  const sections = Array.isArray(textOrSections) ? textOrSections : [textOrSections];
  const logoUrl = `${window.location.origin}/logo.png`;
  const paperMm = width === 58 ? '58mm' : '80mm';
  const printableMm = width === 58 ? '48mm' : '72mm';

  return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Thermal Receipt</title>
          <style>
            @page {
              size: ${paperMm} auto;
              margin: 0mm !important;
            }
            * {
              box-sizing: border-box;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #fff;
              color: #000;
              width: 100% !important;
            }
            body {
              font-family: 'Consolas', 'Courier New', Courier, monospace;
              font-size: ${width === 58 ? '9px' : '10.6px'};
              line-height: 1.16;
              letter-spacing: 0px;
              width: ${printableMm};
              max-width: ${printableMm};
              padding: 1mm 1mm;
              margin: 0 auto;
            }
            .slip-logo {
              display: block;
              height: 72px;
              width: auto;
              margin: 0 auto 4px;
              filter: grayscale(1) contrast(1.4);
            }
            .slip-divider {
              border-top: 1px dashed #666;
              margin: 5px 0;
              page-break-after: always;
              break-after: page;
            }
            pre {
              margin: 0;
              white-space: pre;
              font-family: inherit;
              font-size: inherit;
              line-height: inherit;
              letter-spacing: inherit;
              width: 100%;
              overflow: visible;
              word-break: normal;
            }
            @media print {
              @page {
                size: ${paperMm} auto;
                margin: 0mm !important;
              }
              html {
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              body {
                font-family: 'Consolas', 'Courier New', Courier, monospace !important;
                font-size: ${width === 58 ? '9px' : '10.6px'} !important;
                line-height: 1.16 !important;
                letter-spacing: 0px !important;
                width: ${printableMm} !important;
                max-width: ${printableMm} !important;
                padding: 0.5mm 1mm !important;
                margin: 0 auto !important;
              }
              .slip-logo {
                display: block;
                height: 72px;
                width: auto;
                margin: 0 auto 4px;
                filter: grayscale(1) contrast(1.4);
              }
              .slip-divider {
                border-top: 1px dashed #666;
                margin: 5px 0;
              }
              pre {
                overflow: visible !important;
                width: 100% !important;
                white-space: pre !important;
              }
            }
          </style>
        </head>
        <body>
          ${sections
            .map(
              (sec, idx) =>
                `${idx > 0 ? '<div class="slip-divider"></div>' : ''}<img src="${logoUrl}" class="slip-logo" alt="Fizz & Brew" /><pre>${escapeHtml(sec)}</pre>`
            )
            .join('')}
          ${
            autoPrint
              ? `<script>
            window.onload = function() {
              window.focus();
              window.print();
              setTimeout(function() {
                window.frameElement?.remove();
              }, 1000);
            };
          </script>`
              : ''
          }
        </body>
      </html>
    `;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

