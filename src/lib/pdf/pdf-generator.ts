import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface ReportData {
  title: string;
  dateRange: string;
  stats: {
    totalRevenue: number;
    totalTransactions: number;
    paidTransactions: number;
    unpaidTransactions: number;
    partialTransactions: number;
  };
  topProducts: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  topServices: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  transactions: Array<{
    nomor_transaksi: string;
    tanggal: string;
    pelanggan: string;
    total: number;
    status: string;
  }>;
}

export const generatePDFReport = async (data: ReportData): Promise<void> => {
  // Create a new PDF document
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  
  // Define margins and column widths
  const margin = 15;
  const contentWidth = pageWidth - (margin * 2);
  const col1 = margin;
  const col2 = pageWidth / 2;
  const col3 = pageWidth - margin - 30;
  
  // Helper function to add text with word wrap
  const addText = (text: string, x: number, y: number, maxWidth: number, fontSize = 10, isBold = false, align: 'left' | 'center' | 'right' = 'left') => {
    pdf.setFontSize(fontSize);
    if (isBold) {
      pdf.setFont('helvetica', 'bold');
    } else {
      pdf.setFont('helvetica', 'normal');
    }
    
    // Ensure text is horizontal by explicitly setting the text direction
    const lines = pdf.splitTextToSize(text, maxWidth);
    if (align === 'center') {
      pdf.text(lines, x, y, { align: 'center', baseline: 'top' });
    } else if (align === 'right') {
      pdf.text(lines, x, y, { align: 'right', baseline: 'top' });
    } else {
      pdf.text(lines, x, y, { baseline: 'top' });
    }
    return y + (lines.length * fontSize * 0.35);
  };
  
  // Helper function to add a table with borders
  const addTable = (headers: string[], rows: string[][], startY: number, columnWidths: number[]) => {
    // Check if we need a new page
    const requiredHeight = 10 + (rows.length * 8) + 10;
    let currentY = startY;
    
    if (currentY + requiredHeight > pageHeight - 30) {
      pdf.addPage();
      currentY = margin;
    }
    
    // Add table headers with background
    pdf.setFillColor(240, 240, 240);
    pdf.rect(margin, currentY - 5, contentWidth, 10, 'F');
    pdf.setLineWidth(0.1);
    pdf.rect(margin, currentY - 5, contentWidth, 10);
    
    // Draw vertical lines for columns
    let xPos = margin;
    columnWidths.forEach((width, index) => {
      if (index > 0) {
        pdf.line(xPos, currentY - 5, xPos, currentY + 5);
      }
      xPos += width;
    });
    
    // Add header text
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    xPos = margin + 2;
    headers.forEach((header, index) => {
      addText(header, xPos, currentY, columnWidths[index] - 4, 9, true);
      xPos += columnWidths[index];
    });
    
    currentY += 10;
    
    // Add table rows with alternating colors
    rows.forEach((row, rowIndex) => {
      // Add alternating row background
      if (rowIndex % 2 === 0) {
        pdf.setFillColor(250, 250, 250);
        pdf.rect(margin, currentY - 4, contentWidth, 7, 'F');
      }
      
      // Draw row borders
      pdf.setLineWidth(0.05);
      pdf.rect(margin, currentY - 4, contentWidth, 7);
      
      // Draw vertical lines for columns
      xPos = margin;
      columnWidths.forEach((width, index) => {
        if (index > 0) {
          pdf.line(xPos, currentY - 4, xPos, currentY + 3);
        }
        xPos += width;
      });
      
      // Add row text
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      xPos = margin + 2;
      row.forEach((cell, index) => {
        addText(cell, xPos, currentY, columnWidths[index] - 4, 8, false);
        xPos += columnWidths[index];
      });
      
      currentY += 7;
    });
    
    // Add bottom border
    pdf.setLineWidth(0.1);
    pdf.line(margin, currentY - 4, pageWidth - margin, currentY - 4);
    
    return currentY + 10;
  };
  
  // Helper function to add a new page if needed
  const checkPageBreak = (currentY: number, requiredHeight: number) => {
    if (currentY + requiredHeight > pageHeight - 30) {
      pdf.addPage();
      return margin; // Reset Y position to top with margin
    }
    return currentY;
  };
  
  // Add header with better styling
  let currentY = margin;
  
  // Add header background
  pdf.setFillColor(41, 98, 255);
  pdf.rect(margin, currentY - 5, contentWidth, 25, 'F');
  
  // Add title with explicit font settings to prevent vertical text
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(255, 255, 255);
  pdf.text('LAPORAN PENJUALAN', pageWidth / 2, currentY + 8, { align: 'center' });
  
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.text('POS System', pageWidth / 2, currentY + 16, { align: 'center' });
  
  // Reset text color to black
  pdf.setTextColor(0, 0, 0);
  currentY += 20;
  
  // Add date range with better formatting
  pdf.setFillColor(245, 245, 245);
  pdf.rect(margin, currentY - 3, contentWidth, 15, 'F');
  pdf.setLineWidth(0.1);
  pdf.rect(margin, currentY - 3, contentWidth, 15);
  
  currentY = addText(`Periode: ${data.dateRange}`, margin + 5, currentY + 2, contentWidth - 10, 9, true);
  currentY = addText(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })}`, margin + 5, currentY, contentWidth - 10, 8);
  currentY += 10;
  
  // Add statistics section with better layout
  currentY = checkPageBreak(currentY, 60);
  currentY = addText('RINGKASAN STATISTIK', margin, currentY, contentWidth, 12, true);
  currentY += 8;
  
  // Create stats cards layout with improved colors
  const statsCards = [
    { label: 'Total Pendapatan', value: `Rp ${data.stats.totalRevenue.toLocaleString('id-ID')}`, bgColor: [59, 130, 246], textColor: [255, 255, 255] },
    { label: 'Total Transaksi', value: data.stats.totalTransactions.toString(), bgColor: [16, 185, 129], textColor: [255, 255, 255] },
    { label: 'Transaksi Lunas', value: data.stats.paidTransactions.toString(), bgColor: [34, 197, 94], textColor: [255, 255, 255] },
    { label: 'Belum Dibayar', value: data.stats.unpaidTransactions.toString(), bgColor: [239, 68, 68], textColor: [255, 255, 255] },
    { label: 'Kurang Bayar', value: data.stats.partialTransactions.toString(), bgColor: [245, 158, 11], textColor: [255, 255, 255] }
  ];
  
  // Add stats as cards
  const cardWidth = (contentWidth - 15) / 2;
  const cardHeight = 20;
  let cardX = margin;
  let cardY = currentY;
  
  statsCards.forEach((card, index) => {
    // Alternate position for cards
    if (index % 2 === 1) {
      cardX = margin + cardWidth + 15;
    } else {
      cardX = margin;
      if (index > 0) cardY += cardHeight + 5;
    }
    
    // Add card background with solid color
    pdf.setFillColor(card.bgColor[0], card.bgColor[1], card.bgColor[2]);
    pdf.rect(cardX, cardY - 3, cardWidth, cardHeight, 'F');
    
    // Add subtle border
    pdf.setDrawColor(card.bgColor[0] - 20, card.bgColor[1] - 20, card.bgColor[2] - 20);
    pdf.setLineWidth(0.5);
    pdf.rect(cardX, cardY - 3, cardWidth, cardHeight);
    
    // Add card text with white color for contrast
    pdf.setTextColor(card.textColor[0], card.textColor[1], card.textColor[2]);
    addText(card.label, cardX + 5, cardY + 2, cardWidth - 10, 8, true);
    addText(card.value, cardX + 5, cardY + 10, cardWidth - 10, 10, true);
    
    pdf.setTextColor(0, 0, 0); // Reset text color
  });
  
  currentY = cardY + cardHeight + 15;
  currentY = checkPageBreak(currentY, 60);
  
  // Add top products section with table
  if (data.topProducts.length > 0) {
    currentY = addText('PRODUK TERLARIS', margin, currentY, contentWidth, 12, true);
    currentY += 5;
    
    const headers = ['Nama Produk', 'Jumlah', 'Pendapatan'];
    const columnWidths = [contentWidth * 0.5, contentWidth * 0.2, contentWidth * 0.3];
    const rows = data.topProducts.map(product => [
      product.name,
      product.quantity.toString(),
      `Rp ${product.revenue.toLocaleString('id-ID')}`
    ]);
    
    currentY = addTable(headers, rows, currentY, columnWidths);
    currentY += 5;
  }
  
  currentY = checkPageBreak(currentY, 60);
  
  // Add top services section with table
  if (data.topServices.length > 0) {
    currentY = addText('LAYANAN TERLARIS', margin, currentY, contentWidth, 12, true);
    currentY += 5;
    
    const headers = ['Nama Layanan', 'Jumlah', 'Pendapatan'];
    const columnWidths = [contentWidth * 0.5, contentWidth * 0.2, contentWidth * 0.3];
    const rows = data.topServices.map(service => [
      service.name,
      service.quantity.toString(),
      `Rp ${service.revenue.toLocaleString('id-ID')}`
    ]);
    
    currentY = addTable(headers, rows, currentY, columnWidths);
    currentY += 5;
  }
  
  currentY = checkPageBreak(currentY, 60);
  
  // Add transactions section with table
  if (data.transactions.length > 0) {
    currentY = addText('DAFTAR TRANSAKSI', margin, currentY, contentWidth, 12, true);
    currentY += 5;
    
    const headers = ['Nomor', 'Tanggal', 'Pelanggan', 'Total', 'Status'];
    const columnWidths = [contentWidth * 0.2, contentWidth * 0.2, contentWidth * 0.25, contentWidth * 0.2, contentWidth * 0.15];
    const rows = data.transactions.map(transaction => [
      transaction.nomor_transaksi.length > 12
        ? transaction.nomor_transaksi.substring(0, 10) + '...'
        : transaction.nomor_transaksi,
      transaction.tanggal,
      transaction.pelanggan.length > 18
        ? transaction.pelanggan.substring(0, 15) + '...'
        : transaction.pelanggan,
      `Rp ${transaction.total.toLocaleString('id-ID')}`,
      transaction.status
    ]);
    
    currentY = addTable(headers, rows, currentY, columnWidths);
  }
  
  // Add footer with better styling
  const totalPages = pdf.internal.pages.length - 1;
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    
    // Add footer background
    pdf.setFillColor(245, 245, 245);
    pdf.rect(margin, pageHeight - 15, contentWidth, 10, 'F');
    
    // Add footer text
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'italic');
    pdf.setTextColor(100, 100, 100);
    pdf.text(`Halaman ${i} dari ${totalPages}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
    
    // Add footer line
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.1);
    pdf.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
    
    pdf.setTextColor(0, 0, 0); // Reset text color
  }
  
  // Save the PDF
  const fileName = `Laporan_Penjualan_${new Date().toISOString().split('T')[0]}.pdf`;
  pdf.save(fileName);
};

export const generatePDFFromElement = async (elementId: string, fileName: string): Promise<void> => {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Element with ID ${elementId} not found`);
  }
  
  // Create canvas from the element
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff'
  });
  
  // Get the image data
  const imgData = canvas.toDataURL('image/png');
  
  // Create PDF
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  
  // Calculate the image dimensions to fit the page
  const imgWidth = pageWidth - 20; // 10mm margin on each side
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  
  let heightLeft = imgHeight;
  let position = 10; // 10mm top margin
  
  // Add first page
  pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
  heightLeft -= pageHeight - 20; // Subtract top and bottom margins
  
  // Add new pages if needed
  while (heightLeft > 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }
  
  // Save the PDF
  pdf.save(fileName);
};