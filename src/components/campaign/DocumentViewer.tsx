import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Download, ExternalLink, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Button } from "@/components/ui/button";
import type { Campaign } from "@/data/campaign";

type Document = Campaign["documentos"][number];

function DocumentPreview({ document }: { document: Document }) {
  const isPdf = document.url.toLowerCase().endsWith(".pdf");
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(1, element.clientWidth - 32)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isPdf) return;
    let disposed = false;
    let task: ReturnType<typeof import("pdfjs-dist").getDocument> | undefined;
    setLoading(true);
    setError(false);
    setPdf(null);
    async function load() {
      try {
        const [reader, worker] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        if (disposed) return;
        reader.GlobalWorkerOptions.workerSrc = worker.default;
        task = reader.getDocument({ url: document.url });
        const result = await task.promise;
        if (!disposed) setPdf(result);
      } catch {
        if (!disposed) { setError(true); setLoading(false); }
      }
    }
    void load();
    return () => { disposed = true; void task?.destroy(); };
  }, [document.url, isPdf, attempt]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas || !width) return;
    const currentPdf = pdf;
    let disposed = false;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined;
    setLoading(true);
    async function render() {
      try {
        const sheet = await currentPdf.getPage(page);
        if (disposed || !canvas) return;
        const natural = sheet.getViewport({ scale: 1 });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = sheet.getViewport({ scale: width * zoom / natural.width * ratio });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        renderTask = sheet.render({ canvas, viewport });
        await renderTask.promise;
        if (!disposed) { setLoading(false); setError(false); }
      } catch {
        if (!disposed) { setError(true); setLoading(false); }
      }
    }
    void render();
    return () => { disposed = true; renderTask?.cancel(); };
  }, [pdf, page, zoom, width]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-11 w-11" title="Diminuir" aria-label="Diminuir" disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, value - 0.5))}><ZoomOut /></Button>
          <span className="w-12 text-center text-sm tabular-nums" aria-live="polite">{zoom * 100}%</span>
          <Button variant="ghost" size="icon" className="h-11 w-11" title="Ampliar" aria-label="Ampliar" disabled={zoom >= 3 || error} onClick={() => setZoom((value) => Math.min(3, value + 0.5))}><ZoomIn /></Button>
        </div>
        {isPdf && pdf && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-11 w-11" title="Página anterior" aria-label="Página anterior" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft /></Button>
            <span className="text-sm tabular-nums" aria-live="polite">{page} / {pdf.numPages}</span>
            <Button variant="ghost" size="icon" className="h-11 w-11" title="Próxima página" aria-label="Próxima página" disabled={page >= pdf.numPages} onClick={() => setPage((value) => value + 1)}><ChevronRight /></Button>
          </div>
        )}
      </div>
      <div ref={viewportRef} className="min-h-0 flex-1 overflow-auto bg-muted p-4" tabIndex={0} aria-label="Conteúdo do laudo">
        {loading && !error && <p role="status" className="mb-3 text-center text-sm text-muted-foreground">Carregando laudo…</p>}
        {error && (
          <div role="alert" className="mx-auto max-w-sm py-10 text-center">
            <p className="text-sm">Não foi possível exibir o laudo. Você ainda pode baixar ou abrir o arquivo original.</p>
            <Button variant="outline" className="mt-4" onClick={() => { setError(false); setLoading(true); setAttempt((value) => value + 1); }}><RotateCcw /> Tentar novamente</Button>
          </div>
        )}
        <div className={error ? "hidden" : "mx-auto"} style={{ width: `${zoom * 100}%` }}>
          {isPdf ? (
            <canvas ref={canvasRef} className="block h-auto w-full" role="img" aria-label={`${document.titulo}, página ${page}`} />
          ) : (
            <img key={attempt} src={document.url} alt={document.titulo} className="block h-auto w-full" onLoad={() => setLoading(false)} onError={() => { setError(true); setLoading(false); }} />
          )}
        </div>
      </div>
    </>
  );
}

export function DocumentViewer({ document }: { document: Document }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button className="h-11 min-w-0 flex-1 px-3 text-xs">Visualizar <ExternalLink /></Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/60" />
        <Dialog.Content className="fixed inset-x-2 top-1/2 z-50 flex h-[92dvh] -translate-y-1/2 flex-col overflow-hidden rounded-lg bg-card shadow-lift sm:inset-x-auto sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-4xl sm:-translate-x-1/2">
          <div className="flex items-start justify-between gap-3 border-b border-border p-4">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold leading-snug">{document.titulo}</Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-muted-foreground">{document.emissor} · {document.data}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" title="Fechar laudo" aria-label="Fechar laudo"><X /></Button></Dialog.Close>
          </div>
          <DocumentPreview document={document} />
          <div className="flex flex-wrap gap-2 border-t border-border p-3">
            <Button asChild className="h-11 flex-1"><a href={document.url} download><Download /> Baixar laudo</a></Button>
            <Button asChild variant="outline" className="h-11 flex-1"><a href={document.url} target="_blank" rel="noopener noreferrer"><ExternalLink /> Abrir original</a></Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}