"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Download, Share2, ArrowLeft, Printer } from "@/lib/icons";
import { useAuth } from "@/lib/auth-context";
import { authHeaders } from "@/lib/auth-headers";
import {
  addEthiopicFont,
  drawText,
  hasEthiopicText,
  removeEmoji,
} from "@/lib/pdf-fonts";
import jsPDF from "jspdf";

interface ReceiptTransaction {
  id: string;
  type: string;
  referenceNumber: string;
  recipientName: string;
  recipientPhone?: string;
  recipientAccount?: string;
  bankName?: string;
  amount: number;
  currency: string;
  fee?: number;
  exchangeRate?: number;
  message?: string;
  status: string;
  date: string;
}

type Row = [label: string, value: string | undefined];

export default function TransactionReceiptPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [transaction, setTransaction] = useState<ReceiptTransaction | null>(
    null
  );
  const [error, setError] = useState("");

  // Always load the saved transaction, so a receipt can't be edited via its URL
  useEffect(() => {
    const loadTransaction = async () => {
      try {
        const res = await fetch(`/api/transactions/${params.id}`, {
          headers: authHeaders(),
        });
        const data = await res.json();
        // Only completed transfers the user sent have a receipt
        if (
          data.success &&
          data.data.type === "sent" &&
          data.data.status === "completed"
        ) {
          setTransaction(data.data);
        } else if (data.error?.code?.startsWith("AUTH_")) {
          setError("Please log in to view this receipt.");
        } else {
          setError("Receipt not found.");
        }
      } catch {
        setError("Could not load this receipt. Please try again.");
      }
    };
    loadTransaction();
  }, [params.id]);

  if (!transaction) {
    return (
      <div className="container mx-auto p-4">
        <Card className="p-12 text-center">
          <p>{error || "Loading receipt..."}</p>
          {error && (
            <Button
              onClick={() => router.push("/dashboard/transactions")}
              className="mx-auto mt-4"
            >
              Back to Transactions
            </Button>
          )}
        </Card>
      </div>
    );
  }

  const { amount, currency, fee, exchangeRate } = transaction;
  const formatMoney = (value: number, code: string) => {
    const formatted = value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return code === "USD" ? `$${formatted} USD` : `${formatted} ${code}`;
  };
  const received = exchangeRate
    ? formatMoney(amount * exchangeRate, "ETB")
    : undefined;
  const completedAt = new Date(transaction.date).toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Details we don't have are left out rather than filled in
  const known = (rows: Row[]) => rows.filter(([, value]) => value);
  const senderRows = known([
    ["Name", user?.name],
    ["Email", user?.email],
  ]);
  const recipientRows = known([
    ["Name", transaction.recipientName],
    ["Phone", transaction.recipientPhone],
    ["Bank", transaction.bankName],
    ["Account", transaction.recipientAccount],
  ]);
  const breakdownRows = known([
    ["Transfer Amount", formatMoney(amount, currency)],
    [
      "Exchange Rate",
      exchangeRate && `1 ${currency} = ${exchangeRate.toFixed(2)} ETB`,
    ] as Row,
    ["Service Fee", fee === undefined ? undefined : formatMoney(fee, currency)],
  ]);
  const total = formatMoney(amount + (fee ?? 0), currency);

  const handleDownload = async () => {
    try {
      console.log("[v0] PDF download button clicked!");

      // Show loading state
      const downloadBtn = document.querySelector(
        "[data-pdf-download]"
      ) as HTMLButtonElement;

      if (downloadBtn) {
        downloadBtn.innerHTML = "⏳ Generating PDF...";
        downloadBtn.disabled = true;
      }

      // Create a simple text-based PDF that always works
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const userText = [...senderRows, ...recipientRows]
        .map(([, value]) => value)
        .concat(transaction.message)
        .join(" ");
      if (hasEthiopicText(userText)) {
        await addEthiopicFont(pdf);
      }

      let yPosition = 30;

      // Header
      pdf.setFontSize(20);
      pdf.setFont("helvetica", "bold");
      pdf.text("GOOZ X REMITTANCE", 105, yPosition, { align: "center" });

      yPosition += 15;
      pdf.setFontSize(16);
      pdf.text("TRANSACTION RECEIPT", 105, yPosition, { align: "center" });

      yPosition += 20;

      // Reference Number
      pdf.setFontSize(14);
      pdf.setFont("helvetica", "bold");
      pdf.text("Reference Number:", 20, yPosition);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(12);
      pdf.text(transaction.referenceNumber, 75, yPosition);

      yPosition += 15;

      // Transaction Details
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Transaction Details:", 20, yPosition);

      yPosition += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);

      const details = [
        `You Sent: ${formatMoney(amount, currency)}`,
        ...(received ? [`Recipient Gets: ${received}`] : []),
        ...breakdownRows.slice(1).map(([label, value]) => `${label}: ${value}`),
        `Total Paid: ${total}`,
      ];

      details.forEach((detail) => {
        pdf.text(detail, 25, yPosition);
        yPosition += 8;
      });

      yPosition += 10;

      // Sender Information
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Sender Information:", 20, yPosition);

      yPosition += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);

      const senderInfo = senderRows.map(
        ([label, value]) => `${label}: ${value}`
      );

      senderInfo.forEach((info) => {
        drawText(pdf, info, 25, yPosition);
        yPosition += 8;
      });

      yPosition += 10;

      // Recipient Information
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Recipient Information:", 20, yPosition);

      yPosition += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);

      const recipientInfo = recipientRows.map(
        ([label, value]) => `${label}: ${value}`
      );

      recipientInfo.forEach((info) => {
        drawText(pdf, info, 25, yPosition);
        yPosition += 8;
      });

      yPosition += 10;

      // Timing
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Transaction Timing:", 20, yPosition);

      yPosition += 10;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);

      pdf.text(`Completed: ${completedAt}`, 25, yPosition);

      yPosition += 15;

      // Message (if exists)
      const message = removeEmoji(transaction.message ?? "");
      if (message) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(12);
        pdf.text("Message:", 20, yPosition);

        yPosition += 10;
        pdf.setFontSize(10);
        drawText(pdf, `"${message}"`, 25, yPosition, 160);
      }

      // Footer
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(128, 128, 128);
      pdf.text(
        `Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`,
        20,
        pageHeight - 15
      );

      pdf.text(
        "Thank you for using GoozX Remittance | support@goozx.com | +1-800-GOOZX",
        20,
        pageHeight - 10
      );

      // Download PDF
      const fileName = `GoozX-Receipt-${transaction.referenceNumber}.pdf`;
      console.log("[v0] Saving PDF:", fileName);

      pdf.save(fileName);

      console.log("[v0] PDF downloaded successfully");

      // Reset button
      if (downloadBtn) {
        downloadBtn.innerHTML = "✅ PDF Downloaded";
        setTimeout(() => {
          downloadBtn.innerHTML =
            '<svg class="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l4-4m-4 4l-4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>Download PDF';
          downloadBtn.disabled = false;
        }, 2000);
      }
    } catch (error) {
      console.error("[v0] Error generating PDF:", error);
      alert(
        `Failed to generate PDF: ${
          error instanceof Error ? error.message : "Unknown error"
        }. Check console for details.`
      );

      // Reset button
      const downloadBtn = document.querySelector(
        "[data-pdf-download]"
      ) as HTMLButtonElement;
      if (downloadBtn) {
        downloadBtn.innerHTML =
          '<svg class="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l4-4m-4 4l-4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>Download PDF';
        downloadBtn.disabled = false;
      }
    }
  };

  const handleShare = () => {
    // In real app, use Web Share API
    console.log("[v0] Sharing receipt...");
    if (navigator.share) {
      navigator
        .share({
          title: "Transaction Receipt",
          text: `Receipt for transaction ${transaction.referenceNumber}`,
          url: window.location.href,
        })
        .catch((err) => console.log("Error sharing:", err));
    } else {
      alert("Share functionality would be implemented here");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-white print:hidden">
        <div className="container mx-auto px-4 py-4">
          <Button
            variant="ghost"
            onClick={() => router.push("/dashboard/transactions")}
            className="mb-2"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Transactions
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Actions - Hide on print */}
        <div className="flex justify-end gap-3 mb-6 print:hidden">
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
          <Button variant="outline" onClick={handleShare}>
            <Share2 className="mr-2 h-4 w-4" />
            Share
          </Button>
          <Button
            onClick={handleDownload}
            className="bg-primary"
            data-pdf-download
          >
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
        </div>

        {/* Receipt Card */}
        <Card
          className="p-8 print:shadow-none print:border-0"
          data-receipt-content
        >
          {/* Header */}
          <div className="text-center mb-8 pb-6 border-b">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-success/10 mb-4">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
            <h1 className="text-3xl font-bold text-primary mb-2">
              Transaction Receipt
            </h1>
            <p className="text-muted-foreground">
              Transfer Completed Successfully
            </p>
          </div>

          {/* Reference Number */}
          <div className="bg-muted/50 rounded-lg p-4 mb-6 text-center">
            <p className="text-sm text-muted-foreground mb-1">
              Reference Number
            </p>
            <p className="text-xl font-mono font-bold text-primary">
              {transaction.referenceNumber}
            </p>
          </div>

          {/* Transaction Details */}
          <div className="space-y-6 mb-6">
            {/* Amount Section */}
            <div className="bg-primary/5 rounded-lg p-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">You Sent</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatMoney(amount, currency)}
                  </p>
                </div>
                {received && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">
                      Recipient Gets
                    </p>
                    <p className="text-2xl font-bold text-success">
                      {received}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Sender Information */}
            <div>
              <h3 className="font-semibold text-lg mb-3">Sender Information</h3>
              <div className="space-y-2">
                {senderRows.map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recipient Information */}
            <div>
              <h3 className="font-semibold text-lg mb-3">
                Recipient Information
              </h3>
              <div className="space-y-2">
                {recipientRows.map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Transaction Breakdown */}
            <div>
              <h3 className="font-semibold text-lg mb-3">
                Transaction Breakdown
              </h3>
              <div className="space-y-2">
                {breakdownRows.map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 border-t font-semibold">
                  <span>Total Paid</span>
                  <span className="text-primary">
                    {total}
                  </span>
                </div>
              </div>
            </div>

            {/* Timing Information */}
            <div>
              <h3 className="font-semibold text-lg mb-3">Timing</h3>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Completed</span>
                <span className="font-medium text-success">{completedAt}</span>
              </div>
            </div>

            {/* Message */}
            {transaction.message && (
              <div>
                <h3 className="font-semibold text-lg mb-3">Message</h3>
                <p className="break-words text-muted-foreground italic">
                  "{transaction.message}"
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="pt-6 border-t text-center text-sm text-muted-foreground">
            <p className="mb-2">Thank you for using GoozX Remittance</p>
            <p>
              For support, contact us at support@goozx.com or call +1-800-GOOZX
            </p>
            <p className="mt-4 text-xs">
              This is an official receipt for your transaction.
            </p>
          </div>
        </Card>

        {/* Help Text */}
        <p className="text-center text-sm text-muted-foreground mt-6 print:hidden">
          Keep this receipt for your records. You can download or print it
          anytime from your transaction history.
        </p>
      </div>
    </div>
  );
}
