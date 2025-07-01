import type { WorkflowData } from "@shared/schema";
import fs from "fs";
import path from "path";

interface DocumentResult {
  url: string;
  filename: string;
}

export class DocumentService {
  async generateMVPDocument(data: WorkflowData, format: 'pdf' | 'docx' = 'pdf'): Promise<DocumentResult> {
    try {
      if (format === 'pdf') {
        return await this.generatePDF(data);
      } else {
        return await this.generateDOCX(data);
      }
    } catch (error) {
      console.error('Document generation failed:', error);
      throw new Error('Failed to generate document');
    }
  }

  private async generatePDF(data: WorkflowData): Promise<DocumentResult> {
    const PDFKit = await import('pdfkit');
    const PDFDocument = PDFKit.default;
    const doc = new PDFDocument();
    
    const filename = `mvp-configuration-${Date.now()}.pdf`;
    const filepath = path.join(process.cwd(), 'temp', filename);
    
    // Ensure temp directory exists
    await fs.promises.mkdir(path.dirname(filepath), { recursive: true });
    
    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // Document header
    doc.fontSize(24).text('MVP Configuration Document', { align: 'center' });
    doc.moveDown();
    
    // Problem Statement
    if (data.problemStatement) {
      doc.fontSize(18).text('Problem Statement');
      doc.fontSize(12).text(data.problemStatement.refined || data.problemStatement.original);
      doc.moveDown();
    }

    // Market Research
    if (data.marketResearch?.findings) {
      doc.fontSize(18).text('Market Research');
      doc.fontSize(14).text('Market Size:');
      doc.fontSize(12).text(data.marketResearch.findings.marketSize || 'Not available');
      
      if (data.marketResearch.findings.competitors?.length) {
        doc.fontSize(14).text('Competitors:');
        data.marketResearch.findings.competitors.forEach(competitor => {
          doc.fontSize(12).text(`• ${competitor}`);
        });
      }
      doc.moveDown();
    }

    // Root Cause
    if (data.rootCause) {
      doc.fontSize(18).text('Root Cause Analysis');
      doc.fontSize(14).text('Primary Cause:');
      doc.fontSize(12).text(data.rootCause.primaryCause);
      doc.moveDown();
    }

    // ICP
    if (data.icp) {
      doc.fontSize(18).text('Ideal Customer Profile');
      doc.fontSize(14).text(`Name: ${data.icp.name}`);
      doc.fontSize(12).text(data.icp.description);
      doc.moveDown();
    }

    // Product Requirements
    if (data.productRequirements?.features?.length) {
      doc.fontSize(18).text('Product Requirements');
      data.productRequirements.features.forEach(feature => {
        doc.fontSize(14).text(`${feature.name} (${feature.priority})`);
        doc.fontSize(12).text(feature.description);
        doc.moveDown(0.5);
      });
    }

    // Prioritization
    if (data.prioritization?.features?.length) {
      doc.fontSize(18).text('Feature Prioritization');
      doc.fontSize(14).text(`Method: ${data.prioritization.method}`);
      data.prioritization.features
        .sort((a, b) => (b.score || 0) - (a.score || 0))
        .forEach((feature, index) => {
          doc.fontSize(12).text(`${index + 1}. ${feature.name} (Score: ${feature.score?.toFixed(1) || 'N/A'})`);
        });
    }

    doc.end();

    return new Promise((resolve, reject) => {
      stream.on('finish', () => {
        resolve({
          url: `/temp/${filename}`,
          filename,
        });
      });
      stream.on('error', reject);
    });
  }

  private async generateDOCX(data: WorkflowData): Promise<DocumentResult> {
    const docx = await import('docx');
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            text: "MVP Configuration Document",
            heading: HeadingLevel.TITLE,
          }),
          
          // Problem Statement
          ...(data.problemStatement ? [
            new Paragraph({
              text: "Problem Statement",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun(data.problemStatement.refined || data.problemStatement.original),
              ],
            }),
          ] : []),

          // Market Research
          ...(data.marketResearch?.findings ? [
            new Paragraph({
              text: "Market Research",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun({ text: "Market Size: ", bold: true }),
                new TextRun(data.marketResearch.findings.marketSize || 'Not available'),
              ],
            }),
            ...(data.marketResearch.findings.competitors?.map(competitor => 
              new Paragraph({
                children: [new TextRun(`• ${competitor}`)],
              })
            ) || []),
          ] : []),

          // Root Cause
          ...(data.rootCause ? [
            new Paragraph({
              text: "Root Cause Analysis",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun({ text: "Primary Cause: ", bold: true }),
                new TextRun(data.rootCause.primaryCause),
              ],
            }),
          ] : []),

          // ICP
          ...(data.icp ? [
            new Paragraph({
              text: "Ideal Customer Profile",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun({ text: `Name: ${data.icp.name}`, bold: true }),
              ],
            }),
            new Paragraph({
              children: [new TextRun(data.icp.description)],
            }),
          ] : []),

          // Product Requirements
          ...(data.productRequirements?.features?.length ? [
            new Paragraph({
              text: "Product Requirements",
              heading: HeadingLevel.HEADING_1,
            }),
            ...data.productRequirements.features.flatMap(feature => [
              new Paragraph({
                children: [
                  new TextRun({ text: `${feature.name} (${feature.priority})`, bold: true }),
                ],
              }),
              new Paragraph({
                children: [new TextRun(feature.description)],
              }),
            ]),
          ] : []),

          // Prioritization
          ...(data.prioritization?.features?.length ? [
            new Paragraph({
              text: "Feature Prioritization",
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun({ text: `Method: ${data.prioritization.method}`, bold: true }),
              ],
            }),
            ...data.prioritization.features
              .sort((a, b) => (b.score || 0) - (a.score || 0))
              .map((feature, index) => 
                new Paragraph({
                  children: [
                    new TextRun(`${index + 1}. ${feature.name} (Score: ${feature.score?.toFixed(1) || 'N/A'})`),
                  ],
                })
              ),
          ] : []),
        ],
      }],
    });

    const filename = `mvp-configuration-${Date.now()}.docx`;
    const filepath = path.join(process.cwd(), 'temp', filename);
    
    // Ensure temp directory exists
    await fs.promises.mkdir(path.dirname(filepath), { recursive: true });

    const buffer = await Packer.toBuffer(doc);
    await fs.promises.writeFile(filepath, buffer);

    return {
      url: `/temp/${filename}`,
      filename,
    };
  }
}

export const documentService = new DocumentService();
