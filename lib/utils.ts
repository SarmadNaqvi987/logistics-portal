// import { type ClassValue, clsx } from "clsx"
// import { twMerge } from "tailwind-merge"
// import * as XLSX from "xlsx"
// import type { Order, OrderItem } from "@/types"
// import jsPDF from "jspdf"
// import autoTable from "jspdf-autotable"

// export function cn(...inputs: ClassValue[]) {
//   return twMerge(clsx(inputs))
// }

// export function formatCurrency(amount: number): string {
//   return new Intl.NumberFormat("en-US", {
//     style: "currency",
//     currency: "USD",
//   }).format(amount)
// }

// export function formatDate(date: string): string {
//   return new Date(date).toLocaleDateString("en-US", {
//     year: "numeric",
//     month: "short",
//     day: "numeric",
//   })
// }

// export async function parseExcelFile(file: File): Promise<{ orders: Order[]; items: OrderItem[] }> {
//   return new Promise((resolve, reject) => {
//     const reader = new FileReader()

//     reader.onload = (e) => {
//       try {
//         const data = new Uint8Array(e.target?.result as ArrayBuffer)
//         const workbook = XLSX.read(data, { type: "array" })

//         // Assuming the first sheet contains the data
//         const worksheet = workbook.Sheets[workbook.SheetNames[0]]
//         const jsonData = XLSX.utils.sheet_to_json(worksheet)

//         const orders: Order[] = []
//         const items: OrderItem[] = []

//         jsonData.forEach((row: any, index) => {
//           const orderId = crypto.randomUUID()

//           // Create order
//           const order: Order = {
//             id: orderId,
//             booking_date: row["Booking Date"] || new Date().toISOString(),
//             consignee_name: row["Name"] || "",
//             consignee_address: row["Address"] || "",
//             consignee_phone: row["Phone number"] || "",
//             consignee_city: row["city"] || "",
//             cod_amount: Number.parseFloat(row["cod amount"]) || 0,
//             total_weight: Number.parseFloat(row["weight"]) || 0,
//             status: "In Process",
//             payment_status: "No",
//             created_at: new Date().toISOString(),
//           }

//           orders.push(order)

//           // Create order item
//           const item: OrderItem = {
//             id: crypto.randomUUID(),
//             order_id: orderId,
//             product_description: row["product description"] || "",
//             quantity: Number.parseInt(row["qty"]) || 1,
//             weight: Number.parseFloat(row["weight"]) || 0,
//             created_at: new Date().toISOString(),
//           }

//           items.push(item)
//         })

//         resolve({ orders, items })
//       } catch (error) {
//         reject(error)
//       }
//     }

//     reader.onerror = (error) => reject(error)
//     reader.readAsArrayBuffer(file)
//   })
// }

// export async function generatePDF(order: Order): Promise<Blob> {
//   // Create a new PDF document
//   const doc = new jsPDF()

//   // Add company logo or header
//   doc.setFontSize(20)
//   doc.setTextColor(41, 98, 255)
//   doc.text("Logistics Portal", 105, 15, { align: "center" })

//   // Add order summary title
//   doc.setFontSize(16)
//   doc.setTextColor(0, 0, 0)
//   doc.text("Order Summary", 105, 25, { align: "center" })

//   // Add horizontal line
//   doc.setDrawColor(220, 220, 220)
//   doc.line(14, 30, 196, 30)

//   // Order Information
//   doc.setFontSize(14)
//   doc.setTextColor(70, 70, 70)
//   doc.text("Order Information", 14, 40)

//   doc.setFontSize(10)
//   doc.setTextColor(0, 0, 0)
//   doc.text("Order ID:", 14, 50)
//   doc.text(order.id, 50, 50)

//   doc.text("Booking Date:", 14, 57)
//   doc.text(formatDate(order.booking_date), 50, 57)

//   doc.text("COD Amount:", 14, 64)
//   doc.text(formatCurrency(order.cod_amount), 50, 64)

//   doc.text("Total Weight:", 14, 71)
//   doc.text(`${order.total_weight} kg`, 50, 71)

//   doc.text("Status:", 14, 78)
//   doc.text(order.status, 50, 78)

//   doc.text("Payment Status:", 14, 85)
//   doc.text(order.payment_status, 50, 85)

//   // Consignee Information
//   doc.setFontSize(14)
//   doc.setTextColor(70, 70, 70)
//   doc.text("Consignee Information", 110, 40)

//   doc.setFontSize(10)
//   doc.setTextColor(0, 0, 0)
//   doc.text("Name:", 110, 50)
//   doc.text(order.consignee_name, 140, 50)

//   doc.text("Phone:", 110, 57)
//   doc.text(order.consignee_phone, 140, 57)

//   doc.text("Address:", 110, 64)
//   doc.text(order.consignee_address, 140, 64)

//   doc.text("City:", 110, 71)
//   doc.text(order.consignee_city, 140, 71)

//   // Add horizontal line
//   doc.line(14, 95, 196, 95)

//   // Order Items
//   doc.setFontSize(14)
//   doc.setTextColor(70, 70, 70)
//   doc.text("Order Items", 14, 105)

//   // Create table for order items
//   const tableColumn = ["Product Description", "Quantity", "Weight"]
//   const tableRows: any[] = []

//   if (order.items && order.items.length > 0) {
//     order.items.forEach((item) => {
//       const itemData = [item.product_description, item.quantity.toString(), `${item.weight} kg`]
//       tableRows.push(itemData)
//     })
//   } else {
//     tableRows.push(["No items found for this order", "", ""])
//   }

//   // @ts-ignore - jspdf-autotable types
//   autoTable({
//     head: [tableColumn],
//     body: tableRows,
//     startY: 110,
//     theme: "grid",
//     headStyles: {
//       fillColor: [41, 98, 255],
//       textColor: [255, 255, 255],
//       fontStyle: "bold",
//     },
//     alternateRowStyles: {
//       fillColor: [240, 240, 240],
//     },
//   })

//   // Add footer
//   const pageCount = doc.internal.getNumberOfPages()
//   for (let i = 1; i <= pageCount; i++) {
//     doc.setPage(i)
//     doc.setFontSize(8)
//     doc.setTextColor(150, 150, 150)
//     doc.text(
//       `Generated on ${new Date().toLocaleString()} - Page ${i} of ${pageCount}`,
//       105,
//       doc.internal.pageSize.height - 10,
//       { align: "center" },
//     )
//   }

//   // Return the PDF as a blob
//   return doc.output("blob")
// }

// export async function generateExcel(orders: Order[]): Promise<Blob> {
//   // This is a placeholder for Excel generation
//   // In a real application, you would use a library like xlsx
//   const worksheet = XLSX.utils.json_to_sheet(
//     orders.map((order) => ({
//       "Order ID": order.id,
//       "Booking Date": formatDate(order.booking_date),
//       "Consignee Name": order.consignee_name,
//       "Consignee Address": order.consignee_address,
//       "Consignee Phone": order.consignee_phone,
//       "Consignee City": order.consignee_city,
//       "COD Amount": order.cod_amount,
//       "Total Weight": order.total_weight,
//       Status: order.status,
//       "Payment Status": order.payment_status,
//       "Invoice Number": order.invoice_number || "",
//       "Payment ID": order.payment_id || "",
//     })),
//   )

//   const workbook = XLSX.utils.book_new()
//   XLSX.utils.book_append_sheet(workbook, worksheet, "Orders")

//   const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
//   return new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
// }

import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import * as XLSX from "xlsx"
import type { Order, OrderItem } from "@/types"
import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

// Utility to merge Tailwind classes
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format a number as USD currency
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}

// Format ISO date string to "MMM DD, YYYY"
export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

// Parse an uploaded Excel file into Order and OrderItem arrays
export async function parseExcelFile(
  file: File
): Promise<{ orders: Order[]; items: OrderItem[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const rows: any[] = XLSX.utils.sheet_to_json(sheet)

        const orders: Order[] = []
        const items: OrderItem[] = []

        rows.forEach((row) => {
          const orderId = crypto.randomUUID()

          const order: Order & { items?: OrderItem[] } = {
            id: orderId,
            booking_date: row["Booking Date"] || new Date().toISOString(),
            consignee_name: row["Name"] || "",
            consignee_address: row["Address"] || "",
            consignee_phone: row["Phone number"] || "",
            consignee_city: row["city"] || "",
            cod_amount: parseFloat(row["cod amount"]) || 0,
            total_weight: parseFloat(row["weight"]) || 0,
            status: "In Process",
            payment_status: "No",
            created_at: new Date().toISOString(),
            items: [],
          }

          const item: OrderItem = {
            id: crypto.randomUUID(),
            order_id: orderId,
            product_description: row["product description"] || "",
            quantity: parseInt(row["qty"], 10) || 1,
            weight: parseFloat(row["weight"]) || 0,
            created_at: new Date().toISOString(),
          }

          order.items!.push(item)
          orders.push(order)
          items.push(item)
        })

        resolve({ orders, items })
      } catch (err) {
        reject(err)
      }
    }

    reader.onerror = (err) => reject(err)
    reader.readAsArrayBuffer(file)
  })
}

// Generate a PDF summary for a single order
export async function generatePDF(
  order: Order & { items?: OrderItem[] }
): Promise<Blob> {
  const doc = new jsPDF()

  // Header
  doc.setFontSize(20)
  doc.setTextColor(41, 98, 255)
  doc.text("Logistics Portal", 105, 15, { align: "center" })

  doc.setFontSize(16)
  doc.setTextColor(0, 0, 0)
  doc.text("Order Summary", 105, 25, { align: "center" })
  doc.setDrawColor(220, 220, 220)
  doc.line(14, 30, 196, 30)

  // Order info
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Order Information", 14, 40)

  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  const info = [
    ["Order ID:", order.order_id],
    ["Booking Date:", formatDate(order.booking_date)],
    ["COD Amount:", formatCurrency(order.cod_amount)],
    ["Total Weight:", `${order.total_weight} kg`],
    ["Status:", order.status],
    ["Payment Status:", order.payment_status],
  ]
  info.forEach(([label, value], i) => {
    const y = 50 + i * 7
    doc.text(`${label}`, 14, y)
    doc.text(`${value}`, 50, y)
  })

  // Consignee
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Consignee Information", 110, 40)
  doc.setFontSize(10)
  doc.setTextColor(0, 0, 0)
  const consignee = [
    ["Name:", order.consignee_name],
    ["Phone:", order.consignee_phone],
    ["Address:", order.consignee_address],
    ["City:", order.consignee_city],
  ]
  consignee.forEach(([label, value], i) => {
    const y = 50 + i * 7
    doc.text(label, 110, y)
    doc.text(value, 140, y)
  })

  doc.line(14, 95, 196, 95)

  // Items table
  doc.setFontSize(14)
  doc.setTextColor(70, 70, 70)
  doc.text("Order Items", 14, 105)

  const head = [["Product Description", "Quantity", "Weight"]]
  const body = (order.items && order.items.length)
    ? order.items.map(i => [i.product_description, i.quantity.toString(), `${i.weight} kg`])
    : [["No items found for this order", "", ""]]

  autoTable(doc, {
    head,
    body,
    startY: 110,
    theme: "grid",
    headStyles: { fillColor: [41, 98, 255], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 240, 240] },
  })

  // Footer
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(150, 150, 150)
    doc.text(
      `Generated on ${new Date().toLocaleString()} - Page ${i} of ${pageCount}`,
      105,
      doc.internal.pageSize.height - 10,
      { align: "center" }
    )
  }

  return doc.output("blob")
}

// Generate an Excel workbook from orders
export async function generateExcel(
  orders: Order[]
): Promise<Blob> {
  const data = orders.map(o => ({
    "Order ID": o.id,
    "Booking Date": formatDate(o.booking_date),
    "Consignee Name": o.consignee_name,
    "Consignee Address": o.consignee_address,
    "Consignee Phone": o.consignee_phone,
    "Consignee City": o.consignee_city,
    "COD Amount": o.cod_amount,
    "Total Weight": o.total_weight,
    Status: o.status,
    "Payment Status": o.payment_status,
    "Invoice Number": o.invoice_number || "",
    "Payment ID": o.payment_id || "",
  }))

  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, "Orders")

  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" })
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}
