import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import * as XLSX from "xlsx"
import type { Order, OrderItem, Invoice, RiderManifestRecord } from "@/types"
import jsPDF from "jspdf"
import "jspdf-autotable"
import QRCode from "qrcode"
import { supabase } from "./supabase"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "PKR",
  }).format(amount)
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export async function generateInvoiceNumber(companyId: string, invoicePrefix?: string | null): Promise<string> {
  if (!companyId) {
    throw new Error("Company ID is required to generate an invoice number.")
  }

  const { data, error } = await supabase.rpc("generate_company_invoice_number", {
    company_id: companyId,
    invoice_prefix: invoicePrefix ?? null,
  })

  if (error) {
    console.error("Error generating invoice number:", error)
    throw error
  }

  return data
}

export async function generateOrderNumber(companyId: string, orderPrefix?: string | null): Promise<string> {
  if (!companyId) {
    throw new Error("Company ID is required to generate an order number.")
  }

  const { data, error } = await supabase.rpc("generate_company_order_number", {
    company_id: companyId,
    order_prefix: orderPrefix ?? null,
  })

  if (error) {
    console.error("Error generating order number:", error)
    throw error
  }

  return data
}
function normalizeRowKeys(row: Record<string, any>): Record<string, any> {
  const normalized: Record<string, any> = {}
  for (const key in row) {
    normalized[key.toLowerCase()] = row[key]
  }
  return normalized
}
export async function parseExcelFile(
  file: File,
  userEmail: string,
  companyId: string,
  options?: { invoicePrefix?: string | null; orderPrefix?: string | null },
): Promise<{ invoice: Invoice; orders: Order[]; items: OrderItem[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })

        // Assuming the first sheet contains the data
        const worksheet = workbook.Sheets[workbook.SheetNames[0]]
        const jsonData: any = XLSX.utils.sheet_to_json(worksheet)
        console.log("Parsed JSON Data:", jsonData)

        // Generate invoice number
        const invoiceNumber = await generateInvoiceNumber(companyId, options?.invoicePrefix)
        console.log("Parsed JSON Data:", invoiceNumber)
        // Create invoice
        const invoiceId = crypto.randomUUID()
        const invoice: Invoice = {
          id: invoiceId,
          invoice_number: invoiceNumber,
          created_by: userEmail,
          created_at: new Date().toISOString(),
          total_shipments: jsonData.length,
          total_amount: 0, // Will calculate below
          total_paid: 0,
          status: "Pending",
        }
        console.log("Invoice Data:", invoice)
        const orders: Order[] = []
        const items: OrderItem[] = []
        let totalAmount = 0

        // Process each row in the Excel file
        for (const rawRow of jsonData) {
          // Generate tracking ID for each order
          const row = normalizeRowKeys(rawRow)
          const trackingId = await generateOrderNumber(companyId, options?.orderPrefix)
          console.log("Parsed JSON Data:", trackingId)
          const orderId = crypto.randomUUID()
          console.log("Parsed JSON Data:", orderId)
          // Create order
          const order: Order = {
            id: orderId,
            order_id: row["order id"],
            invoice_id: invoiceId,
            tracking_id: trackingId,
            booking_date: convertExcelDate(row["booked date"]) || new Date().toISOString(),
            consignee_name: row["name"] || "",
            consignee_address: row["address"] || "",
            consignee_phone: row["phone"] || "",
            consignee_city: row["city"] || "",
            cod_amount:  Number.parseFloat(String(row["cod amount"]).split(' ').pop() || "0") || 0,
            total_weight: Number.parseFloat(row["weight"]) || 0,
            status: 'In Transit',
            payment_status: "N/A",
            invoice_number: invoiceNumber,
            created_at: new Date().toISOString(),
          }
          console.log("Parsed JSON Data:", order)

          totalAmount += order.cod_amount
          orders.push(order)
          console.log("Order Data:", order)

          // Create order item
          const item: OrderItem = {
            id: crypto.randomUUID(),
            order_id: orderId,
            product_description: row["products"] || "",
            product_detail: row["products"] || "",
            quantity: Number.parseInt(row["quantity"]) || 1,
            weight: Number.parseFloat(row["weight"]) || 0,
            created_at: new Date().toISOString(),
          }
          console.log("Parsed JSON Data:", item)
          items.push(item)
        }

        // Update total amount in invoice
        invoice.total_amount = totalAmount

        resolve({ invoice, orders, items })
      } catch (error) {
        reject(error)
      }
    }

    reader.onerror = (error) => reject(error)
    reader.readAsArrayBuffer(file)
  })
}
function convertExcelDate(serial: number | string | Date): string {
  if (typeof serial === "number") {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30)); // Excel serial 1 = 1900-01-01
    const days = Math.floor(serial);
    const date = new Date(excelEpoch.getTime() + days * 86400 * 1000);
    return date.toISOString();
  }

  if (serial instanceof Date) {
    return serial.toISOString();
  }

  const parsed = Date.parse(serial);
  return isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}
export async function generatePDF(order: Order): Promise<Blob> {

  // Create a new PDF document
  const doc = new jsPDF()

  // Add company logo or header
  doc.setFontSize(20)
  doc.setTextColor(41, 98, 255)
  doc.text("Logistics Portal", 105, 15, { align: "center" })

  // Add order summary title
  doc.setFontSize(16)
  doc.setTextColor(0, 0, 0)
  doc.text("Order Summary", 105, 25, { align: "center" })

  // Add horizontal line
  doc.setDrawColor(220, 220, 220)
  doc.line(14, 30, 196, 30)

  // Order Information
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Order Information", 14, 40)

  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  doc.text("Order ID:", 14, 50)
  doc.text(order.id, 50, 50)

  doc.text("Tracking ID:", 14, 57)
  doc.text(order.tracking_id || "N/A", 50, 57)

  doc.text("Booking Date:", 14, 64)
  doc.text(formatDate(order.booking_date), 50, 64)

  doc.text("COD Amount:", 14, 71)
  doc.text(formatCurrency(order.cod_amount), 50, 71)

  doc.text("Total Weight:", 14, 78)
  doc.text(`${order.total_weight} kg`, 50, 78)

  doc.text("Status:", 14, 85)
  doc.text(order.status, 50, 85)

  doc.text("Payment Status:", 14, 92)
  doc.text(order.payment_status, 50, 92)

  // Consignee Information
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Consignee Information", 110, 40)

  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  doc.text("Name:", 110, 50)
  doc.text(order.consignee_name, 140, 50)

  doc.text("Phone:", 110, 57)
  doc.text(order.consignee_phone, 140, 57)

  doc.text("Address:", 110, 64)
  doc.text(order.consignee_address, 140, 64)

  doc.text("City:", 110, 71)
  doc.text(order.consignee_city, 140, 71)

  // Add horizontal line
  doc.line(14, 100, 196, 100)

  // Order Items
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Order Items", 14, 110)

  // Create table for order items
  const tableColumn = ["Product Description", "Quantity", "Weight"]
  const tableRows: any[] = []

  if (order.items && order.items.length > 0) {
    order.items.forEach((item) => {
      const itemData = [item.product_description, item.quantity.toString(), `${item.weight} kg`]
      tableRows.push(itemData)
    })
  } else {
    tableRows.push(["No items found for this order", "", ""])
  }

  // @ts-ignore - jspdf-autotable types
  doc.autoTable({
    head: [tableColumn],
    body: tableRows,
    startY: 115,
    theme: "grid",
    headStyles: {
      fillColor: [41, 98, 255],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [240, 240, 240],
    },
  })

  // Add footer
  addPdfFooter(doc)

  // Return the PDF as a blob
  return doc.output("blob")
}
async function addShippingLabelToPDF(doc: jsPDF, order: Order, startY = 0, scale = 0.7): Promise<void> {

  doc.setFillColor(255, 255, 255)
  doc.rect(10, startY, 190, 190 * scale, "F")

  // Header
  doc.setFillColor(233, 1, 0)
  doc.rect(10, startY, 190, 15 * scale, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14 * scale)
  doc.setFont("helvetica", "bold")
  doc.text("AJN LOGISTICS", 20, startY + 10 * scale)
  doc.text("SHIPMENT TRACKING", 105, startY + 10 * scale, { align: "center" })

  // Borders
  doc.setDrawColor(0)
  doc.setLineWidth(0.5)
  doc.rect(10, startY, 190, 190 * scale)
  doc.line(10, startY + 15 * scale, 200, startY + 15 * scale)
  doc.line(105, startY + 15 * scale, 105, startY + 95 * scale)
  doc.line(10, startY + 30 * scale, 200, startY + 30 * scale)
  doc.line(10, startY + 95 * scale, 200, startY + 95 * scale)

  // Section headers
  doc.setFillColor(44, 44, 44)
  doc.rect(10, startY + 15 * scale, 95, 15 * scale, "F")
  doc.rect(105, startY + 15 * scale, 95, 15 * scale, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(11 * scale)
  doc.text("CONSIGNEE INFORMATION", 57.5, startY + 25 * scale, { align: "center" })
  doc.text("SHIPPER INFORMATION", 152.5, startY + 25 * scale, { align: "center" })

  // Consignee Info
  doc.setTextColor(0, 0, 0)
  doc.setFontSize(10 * scale)
  doc.setFont("helvetica", "bold")
  doc.text("Name:", 15, startY + 40 * scale)
  doc.setFont("helvetica", "normal")
  doc.text(order.consignee_name, 40, startY + 40 * scale)

  doc.setFont("helvetica", "bold")
  doc.text("Address:", 15, startY + 50 * scale)
  const baseAddressY = startY + 50 * scale
  const addressLines = doc.splitTextToSize(order.consignee_address, 60)
  let linesPrinted = 0
  doc.setFont("helvetica", "normal")
  for (let i = 0; i < addressLines.length && i < 3; i++) {
    doc.text(addressLines[i], 40, baseAddressY + i * 5 * scale)
    linesPrinted++
  }

  const nextY = baseAddressY + linesPrinted * 5 * scale + 5 * scale
  doc.setFont("helvetica", "bold")
  doc.text("Phone:", 15, nextY)
  doc.text("City:", 15, nextY + 10 * scale)
  doc.setFont("helvetica", "normal")
  doc.text(order.consignee_phone, 40, nextY)
  doc.text(order.consignee_city, 40, nextY + 10 * scale)

  // Shipper Info
  doc.setFont("helvetica", "bold")
  doc.text("Company:", 110, startY + 40 * scale)
  doc.text("Address:", 110, startY + 50 * scale)
  doc.text("Contact:", 110, startY + 70 * scale)
  doc.setFont("helvetica", "normal")
  doc.text("AJN Logistics", 140, startY + 40 * scale)
  doc.text("123 Logistics Way", 140, startY + 50 * scale)
  doc.text("Business Park, City", 140, startY + 55 * scale)
  doc.text("+1 (555) 123-4567", 140, startY + 70 * scale)

  // Shipment Headers
  doc.setFillColor(44, 44, 44)
  doc.rect(10, startY + 95 * scale, 95, 15 * scale, "F")
  doc.rect(105, startY + 95 * scale, 95, 15 * scale, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(11 * scale)
  doc.text("SHIPMENT DETAILS", 57.5, startY + 105 * scale, { align: "center" })
  doc.text("TRACKING INFORMATION", 152.5, startY + 105 * scale, { align: "center" })

  // Shipment Info
  const shipmentY = startY + 115 * scale
  doc.setTextColor(0, 0, 0)
  doc.setFontSize(10 * scale)
  doc.setFont("helvetica", "bold")
  doc.text("Tracking Number:", 15, shipmentY)
  doc.text("Booking Date:", 15, shipmentY + 10 * scale)
  doc.text("Weight:", 15, shipmentY + 20 * scale)
  doc.text("COD Amount:", 15, shipmentY + 30 * scale)
  doc.text("Production Detail", 15, shipmentY + 40 * scale)
   doc.text("Quantity", 15, shipmentY + 50 * scale)
  doc.setFont("helvetica", "normal")
  doc.text(order.tracking_id ?? order.tracking_number ?? "—", 50, shipmentY)
  doc.text(formatDate(order.booking_date), 50, shipmentY + 10 * scale)
  doc.text(`${order.total_weight} kg`, 50, shipmentY + 20 * scale)
  doc.text(`PKR ${order.cod_amount.toFixed(2)}`, 50, shipmentY + 30 * scale)
  doc.text(`${order.items?.[0]?.product_description || "N/A"}`, 50, shipmentY + 40 * scale)
  doc.text(`${order.items?.[0]?.quantity || "N/A"}`, 50, shipmentY + 50 * scale)
  // Tracking Info
  const trackingId = `${(order.tracking_id ?? order.tracking_number ?? "").toUpperCase()}`
  // doc.setFont("helvetica", "bold")
  // doc.text("Tracking Number:", 110, shipmentY)
  // doc.text("Origin:", 110, shipmentY + 10 * scale)
  // doc.text("Destination:", 110, shipmentY + 20 * scale)
  // doc.setFont("helvetica", "normal")
  // doc.text(trackingId, 150, shipmentY)
  // doc.text("Warehouse", 150, shipmentY + 10 * scale)
  // doc.text(order.consignee_city, 150, shipmentY + 20 * scale)

  // QR Code
  // QR Code (Bigger)
  const qrData = `Tracking Number : ${order.tracking_id ?? order.tracking_number ?? ""}, Name : ${order.consignee_name}, Amount : ${order.cod_amount}, Phone : ${order.consignee_phone}, Address : ${order.consignee_address}`
  const qrY = shipmentY + 10 * scale
  const qrCode = await QRCode.toDataURL(JSON.stringify(qrData), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 200,
  })
  doc.addImage(qrCode, "PNG", 140, qrY, 40 * scale, 40 * scale)
  doc.setFontSize(7 * scale)
  doc.text("SCAN FOR TRACKING", 160, qrY + 42 * scale, { align: "center" })

  // Red banner
  const bannerY = qrY + 45 * scale
  doc.setFillColor(233, 1, 0)
  doc.rect(10, bannerY, 190, 12 * scale, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(13 * scale)
  doc.text(trackingId, 105, bannerY + 8 * scale, { align: "center" })

  // Footer
  const footerY = bannerY + 12 * scale
  doc.setFillColor(44, 44, 44)
  doc.rect(10, footerY, 190, 8 * scale, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(6.5 * scale)
  doc.setFont("helvetica", "normal")
  doc.text("www.ajnlogistics.com", 30, footerY + 5 * scale)
  doc.text("Customer Service: +1 (555) 123-4567", 105, footerY + 5 * scale, { align: "center" })
  doc.text(`Generated: ${new Date().toLocaleString()}`, 190, footerY + 5 * scale, { align: "right" })
}

export async function generateRiderManifestPdf(
  assignments: RiderManifestRecord[],
  meta: { riderName: string; scheduledDate: string; totalCodAmount?: number },
): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 12
  const gutter = 6
  const cardWidth = (pageWidth - margin * 2 - gutter) / 2
  const cardHeight = 50

  const formattedDate = new Date(meta.scheduledDate).toLocaleDateString("en-PK", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  })
  const totalAmountText =
    typeof meta.totalCodAmount === "number"
      ? `PKR ${meta.totalCodAmount.toLocaleString("en-PK")}`
      : "PKR 0"

  doc.setFontSize(16)
  doc.setFont("helvetica", "bold")
  doc.text("AJN Logistics — Rider Manifest", pageWidth / 2, margin, { align: "center" })

  doc.setFontSize(11)
  doc.setFont("helvetica", "normal")
  doc.text(`Rider: ${meta.riderName}`, margin, margin + 8)
  doc.text(`Date: ${formattedDate}`, margin, margin + 14)
  doc.text(`Total COD: ${totalAmountText}`, margin, margin + 20)
  doc.text(`Total Shipments: ${assignments.length}`, margin, margin + 26)

  let x = margin
  let y = margin + 32

  assignments.forEach((assignment, index) => {
    drawManifestCard(doc, {
      assignment,
      index,
      x,
      y,
      width: cardWidth,
      height: cardHeight,
    })

    if (x + cardWidth + gutter + cardWidth <= pageWidth - margin * 0.9) {
      x += cardWidth + gutter
    } else {
      x = margin
      y += cardHeight + gutter
    }

    if (y + cardHeight > pageHeight - margin) {
      doc.addPage()
      x = margin
      y = margin + 10
      doc.setFontSize(12)
      doc.setFont("helvetica", "bold")
      doc.text(`Rider: ${meta.riderName}`, margin, margin)
      doc.setFont("helvetica", "normal")
    }
  })

  addPdfFooter(doc)

  return doc.output("blob")
}

function drawManifestCard(
  doc: jsPDF,
  params: {
    assignment: RiderManifestRecord
    index: number
    x: number
    y: number
    width: number
    height: number
  },
) {
  const { assignment, index, x, y, width, height } = params
  doc.setDrawColor(41, 98, 255)
  doc.setLineWidth(0.4)
  doc.rect(x, y, width, height)

  doc.setFillColor(41, 98, 255)
  doc.rect(x, y, width, 8, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10)
  doc.setFont("helvetica", "bold")
  doc.text(`#${assignment.sequence || index + 1}`, x + 4, y + 5.5)
  doc.text(
    `${assignment.tracking_id ?? assignment.tracking_number ?? "No Tracking"}`,
    x + width - 4,
    y + 5.5,
    { align: "right" },
  )

  doc.setTextColor(0, 0, 0)
  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.text(assignment.consignee_name || "—", x + 4, y + 15)

  doc.setFontSize(9)
  doc.setFont("helvetica", "normal")
  const addressLines = doc.splitTextToSize(assignment.consignee_address || "—", width - 8)
  addressLines.forEach((line: string, lineIndex: number) => {
    doc.text(line, x + 4, y + 21 + lineIndex * 4)
  })

  const addressHeight = Math.min(addressLines.length, 3) * 4
  const nextLineY = y + 21 + addressHeight + 2

  doc.text(`Phone: ${assignment.consignee_phone || "—"}`, x + 4, nextLineY)
  doc.text(
    `COD: PKR ${(assignment.cod_amount ?? 0).toLocaleString("en-PK")}`,
    x + 4,
    nextLineY + 5,
  )
  if (assignment.invoice_number) {
    doc.text(`Invoice: ${assignment.invoice_number}`, x + 4, nextLineY + 10)
  }
}

function addPdfFooter(doc: jsPDF) {
  const pageCount =
    typeof (doc as any).getNumberOfPages === "function"
      ? (doc as any).getNumberOfPages()
      : (doc.internal as any).getNumberOfPages()
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    doc.setPage(pageNumber)
    doc.setFontSize(8)
    doc.setTextColor(120, 120, 120)
    doc.text(
      `Generated on ${new Date().toLocaleString("en-PK")} | Page ${pageNumber} of ${pageCount}`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" },
    )
  }
}
export async function generateShippingLabelPDF(order: Order): Promise<Blob> {
  // Create a new PDF document in landscape orientation
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: "mm",
    format: "a4",
  })

  await addShippingLabelToPDF(doc, order, 40) // Center vertically on the page

  // Return the PDF as a blob
  return doc.output("blob")
}
export async function generateBatchShippingLabelsPDF(orders: Order[]): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const scale = 0.7
  const labelHeight = 190 * scale
  const spacing = 6
  let currentPage = 1

  for (let i = 0; i < orders.length; i += 2) {
    if (i > 0) {
      doc.addPage("a4", "portrait")
      currentPage++
    }
    await addShippingLabelToPDF(doc, orders[i], 10, scale)
    if (i + 1 < orders.length) {
      await addShippingLabelToPDF(doc, orders[i + 1], 10 + labelHeight + spacing, scale)
    }
    doc.setFontSize(8)
    doc.setTextColor(100, 100, 100)
    doc.text(`Page ${currentPage} - Generated on ${new Date().toLocaleString()}`, 105, 287, { align: "center" })
  }

  return doc.output("blob")
}



export async function generateExcel(orders: Order[]): Promise<Blob> {
  // This is a placeholder for Excel generation
  // In a real application, you would use a library like xlsx
  const worksheet = XLSX.utils.json_to_sheet(
    orders.map((order) => ({
      "Order ID": order.id,
      "Tracking ID": order.tracking_id || "N/A",
      "Booking Date": formatDate(order.booking_date),
      "Consignee Name": order.consignee_name,
      "Consignee Address": order.consignee_address,
      "Consignee Phone": order.consignee_phone,
      "Consignee City": order.consignee_city,
      "COD Amount": order.cod_amount,
      "Total Weight": order.total_weight,
      Status: order.status,
      "Payment Status": order.payment_status,
      "Invoice Number": order.invoice_number || "",
      "Payment ID": order.payment_id || "",
    })),
  )

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Orders")

  const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
  return new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}
