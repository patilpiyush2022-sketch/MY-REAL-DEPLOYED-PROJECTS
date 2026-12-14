import type { DocumentPreset } from '../types/extractor';

export interface SampleDocument {
  id: string;
  title: string;
  category: string;
  preset: DocumentPreset;
  imageUrl: string;
  fileName: string;
  subtitle: string;
}

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'sample-invoice',
    title: 'Northstar Cloud Systems',
    category: 'Commercial Invoice',
    preset: 'invoice',
    imageUrl: '/src/assets/images/sample_commercial_invoice_1797259865637.jpg',
    fileName: 'northstar-cloud-invoice-4819.jpg',
    subtitle: 'Multi-line SaaS & infrastructure invoice with tax calculation',
  },
  {
    id: 'sample-receipt',
    title: 'Roastery & Grain Co.',
    category: 'Thermal Receipt',
    preset: 'receipt',
    imageUrl: '/src/assets/images/sample_retail_receipt_1797259867665.jpg',
    fileName: 'roastery-grain-receipt-0472.jpg',
    subtitle: 'Creased retail paper receipt with sales tax, tip & card last-4',
  },
  {
    id: 'sample-po',
    title: 'Apex Precision Manufacturing',
    category: 'Purchase Order',
    preset: 'purchase_order',
    imageUrl: '/src/assets/images/sample_purchase_order_1797259866777.jpg',
    fileName: 'apex-precision-po-90412.jpg',
    subtitle: 'Hardware procurement order with SKUs, shipping & tax',
  },
];

export async function fetchSamplePayload(sample: SampleDocument): Promise<{
  base64Data: string;
  previewDataUrl: string;
  mimeType: string;
  fileName: string;
}> {
  const response = await fetch(sample.imageUrl);
  if (!response.ok) {
    throw new Error(`Could not load sample asset: ${sample.title}`);
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to decode sample document'));
    reader.readAsDataURL(blob);
  });

  const commaIdx = dataUrl.indexOf(',');
  return {
    base64Data: commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl,
    previewDataUrl: dataUrl,
    mimeType: blob.type || 'image/jpeg',
    fileName: sample.fileName,
  };
}
