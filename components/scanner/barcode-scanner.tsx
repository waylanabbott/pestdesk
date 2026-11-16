"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface BarcodeScannerProps {
  onScan: (value: string) => void;
  trigger?: React.ReactNode;
}

export function BarcodeScanner({ onScan, trigger }: BarcodeScannerProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const scannerRef = useRef<HTMLDivElement>(null);
  const html5QrRef = useRef<unknown>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);

    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");

        if (cancelled || !scannerRef.current) return;

        const scannerId = "barcode-scanner-region";
        scannerRef.current.id = scannerId;

        const scanner = new Html5Qrcode(scannerId);
        html5QrRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            onScan(decodedText);
            scanner.stop().catch(() => {});
            setOpen(false);
          },
          () => {}
        );

        if (!cancelled) setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Camera access denied or not available"
          );
          setLoading(false);
        }
      }
    }

    start();

    return () => {
      cancelled = true;
      if (html5QrRef.current) {
        const scanner = html5QrRef.current as { stop: () => Promise<void>; clear: () => void };
        scanner.stop().catch(() => {});
        scanner.clear();
        html5QrRef.current = null;
      }
    };
  }, [open, onScan]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent hover:text-accent-foreground pointer-coarse:min-h-11">
          <Camera className="size-4" /> Scan
        </DialogTrigger>
      )}
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Scan Barcode or QR Code</DialogTitle>
        </DialogHeader>
        <div className="relative min-h-[200px]">
          {loading && !error && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {error ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <X className="size-8 text-red-500" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <p className="text-xs text-muted-foreground">
                Make sure you allow camera access and are on HTTPS.
              </p>
            </div>
          ) : (
            <div ref={scannerRef} className="overflow-hidden rounded-lg" />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
