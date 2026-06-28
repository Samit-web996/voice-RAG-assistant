import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

const outputDir = path.resolve('samples');
const outputPath = path.join(outputDir, 'voice-rag-company-faq.pdf');

fs.mkdirSync(outputDir, { recursive: true });

const doc = new PDFDocument({ margin: 52 });
doc.pipe(fs.createWriteStream(outputPath));

doc.fontSize(22).text('Acme Support Knowledge Base', { underline: true });
doc.moveDown();
doc.fontSize(12).text(
  'This sample PDF is designed for testing a Voice RAG assistant. It contains company FAQ content that can be uploaded, retrieved, and answered from voice or typed questions.'
);

doc.moveDown();
doc.fontSize(16).text('Refund Policy');
doc.fontSize(12).text(
  'Customers can request a refund within 30 days of purchase. Refunds are approved when the product is unused, the invoice is available, and the request is submitted through the support portal. Approved refunds are processed within 5 to 7 business days.'
);

doc.moveDown();
doc.fontSize(16).text('Shipping and Delivery');
doc.fontSize(12).text(
  'Standard delivery usually takes 3 to 5 business days inside metro cities and 6 to 9 business days for remote locations. Customers receive a tracking link by email after the order is shipped.'
);

doc.moveDown();
doc.fontSize(16).text('Technical Support');
doc.fontSize(12).text(
  'Technical support is available Monday to Friday from 9 AM to 6 PM. Customers should share their order ID, device model, error message, and screenshots so the support team can diagnose the problem faster.'
);

doc.moveDown();
doc.fontSize(16).text('Subscription Cancellation');
doc.fontSize(12).text(
  'Subscriptions can be cancelled from the billing dashboard. Cancellation stops future billing, but the current plan remains active until the end of the paid billing cycle.'
);

doc.moveDown();
doc.fontSize(16).text('Data Privacy');
doc.fontSize(12).text(
  'The company stores customer account details, support messages, and billing metadata only for service operations. Customers can request account deletion by contacting privacy support.'
);

doc.end();

console.log(`Sample PDF created at ${outputPath}`);
