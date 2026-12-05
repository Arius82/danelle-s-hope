import { useEffect, useState, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronDown, Copy, QrCode, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { campaign } from "@/data/campaign";
import { track } from "@/lib/analytics";
import { generatePixPayload } from "@/lib/pix";

type Props = {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
};

export function DonationModal({ open, onClose, returnFocusRef }: Props) {
  const [valor, setValor] = useState<number | "outro">(50);
  const [customValor, setCustomValor] = useState("");
  const [copiado, setCopiado] = useState<"chave" | "codigo" | null>(null);
  const [erroCopia, setErroCopia] = useState("");
  const [qrAberto, setQrAberto] = useState(false);

  useEffect(() => {
    if (!open) return;
    track("abrir_modal_pix");
    setCopiado(null);
    setErroCopia("");
    setQrAberto(false);
  }, [open]);

  useEffect(() => {
    if (!copiado) return;
    const timeout = setTimeout(() => setCopiado(null), 2500);
    return () => clearTimeout(timeout);
  }, [copiado]);

  const activeAmount = valor === "outro" ? Number(customValor) : valor;
  const valorValido = Number.isFinite(activeAmount) && activeAmount > 0;
  const payload = generatePixPayload({
    key: campaign.pix.chave,
    name: campaign.pix.titular,
    city: "JOAO PESSOA",
    amount: valorValido ? activeAmount : 0,
  });
  const chaveFormatada = campaign.pix.chave.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");

  const copiarPix = async (tipo: "chave" | "codigo") => {
    const text = tipo === "chave" ? campaign.pix.chave : payload;
    setErroCopia("");
    setCopiado(null);
    try {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        // Keep the fallback inside the dialog's focus boundary.
        document.getElementById("modal-doacao-conteudo")?.appendChild(el);
        try {
          el.select();
          if (!document.execCommand("copy")) throw new Error("Copy failed");
        } finally {
          el.remove();
        }
      }
      setCopiado(tipo);
      track("copiar_pix", { valor: tipo === "codigo" ? activeAmount : 0, tipo });
    } catch {
      setErroCopia("Não foi possível copiar. Selecione a chave acima e copie manualmente.");
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-[2px]" />
        <Dialog.Content
          id="modal-doacao-conteudo"
          onCloseAutoFocus={(event) => {
            if (!returnFocusRef.current) return;
            event.preventDefault();
            returnFocusRef.current.focus();
          }}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 shadow-lift sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-6"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <Dialog.Title className="text-2xl font-semibold">Ajude Danelle com PIX</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                Sua contribuição vai diretamente para a conta da Danelle.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Fechar"
                className="shrink-0 rounded-full"
              >
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <section className="mt-5" aria-label="Dados para conferência bancária">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <ShieldCheck className="h-4 w-4 shrink-0" /> Confira antes de confirmar no banco
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Titular</dt>
                <dd className="font-semibold">{campaign.pix.titular}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">Banco</dt>
                <dd className="font-semibold">{campaign.pix.banco}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">Chave PIX · celular</dt>
                <dd className="select-all text-lg font-bold">{chaveFormatada}</dd>
              </div>
            </dl>
          </section>
          <Button
            onClick={() => copiarPix("chave")}
            className="mt-4 h-14 w-full rounded-xl text-base font-bold"
          >
            {copiado === "chave" ? <Check /> : <Copy />}
            {copiado === "chave" ? "Chave copiada!" : "Copiar Chave PIX"}
          </Button>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            No aplicativo do banco, escolha PIX por chave celular, cole a chave e informe o valor
            que deseja doar.
          </p>
          <p role="status" aria-live="polite" className="sr-only">
            {copiado === "chave"
              ? "Chave PIX copiada."
              : copiado === "codigo"
                ? "Código PIX copiado."
                : ""}
          </p>
          {erroCopia && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {erroCopia}
            </p>
          )}

          <section className="mt-6 border-t border-border pt-5" aria-labelledby="valor-doacao">
            <h3 id="valor-doacao" className="text-base font-semibold">
              Prefere PIX Copia e Cola com valor?
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Valor da doação">
              {campaign.valoresSugeridos.map((v) => (
                <Button
                  key={v}
                  variant={valor === v ? "default" : "outline"}
                  aria-pressed={valor === v}
                  className="h-11 rounded-xl font-bold"
                  onClick={() => {
                    setValor(v);
                    setCopiado(null);
                    track("selecionar_valor", { valor: v });
                  }}
                >
                  R$ {v}
                </Button>
              ))}
              <Button
                variant={valor === "outro" ? "default" : "outline"}
                aria-pressed={valor === "outro"}
                className="col-span-2 h-11 rounded-xl font-bold"
                onClick={() => {
                  setValor("outro");
                  setCustomValor("");
                  setCopiado(null);
                  track("selecionar_valor", { valor: "outro" });
                }}
              >
                Outro valor
              </Button>
            </div>
            {valor === "outro" && (
              <div className="mt-3">
                <label htmlFor="custom-amount" className="text-sm font-semibold">
                  Valor da doação (R$)
                </label>
                <input
                  id="custom-amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={customValor}
                  onChange={(e) => {
                    setCustomValor(e.target.value);
                    setCopiado(null);
                  }}
                  className="mt-2 w-full rounded-xl border border-input bg-card px-4 py-3 font-semibold outline-none focus:border-primary"
                  placeholder="0,00"
                />
              </div>
            )}
            <Button
              variant="outline"
              disabled={!valorValido}
              onClick={() => copiarPix("codigo")}
              className="mt-3 h-12 w-full rounded-xl font-semibold"
            >
              {copiado === "codigo" ? <Check /> : <Copy />}
              {copiado === "codigo" ? "Código copiado!" : "Copiar código com valor"}
            </Button>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Para esse código, use a opção “PIX Copia e Cola” no banco. Confira o valor e o titular
              antes de confirmar.
            </p>
          </section>

          <Button
            variant="ghost"
            aria-expanded={qrAberto}
            aria-controls="pix-qr-code"
            onClick={() => setQrAberto((value) => !value)}
            className="mt-4 h-auto min-h-11 w-full whitespace-normal rounded-xl py-3 text-primary"
          >
            <QrCode /> Está no computador? Ver QR Code{" "}
            <ChevronDown className={qrAberto ? "rotate-180" : ""} />
          </Button>
          {qrAberto && (
            <div id="pix-qr-code" className="mt-3 flex flex-col items-center gap-3">
              <div className="h-44 w-44 overflow-hidden rounded-xl border border-border bg-card p-2">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(payload)}`}
                  alt={`QR Code do PIX da ${campaign.beneficiaria}`}
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
                Escaneie com o aplicativo do banco em outro aparelho e confira os dados antes de
                confirmar.
              </p>
            </div>
          )}
          <div className="mt-5 border-t border-border pt-4 text-center">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Seu compartilhamento e suas orações também são preciosos para nós.
            </p>
            <p className="mt-2 text-xs font-semibold text-primary">Que Deus abençoe você! 🙏</p>
          </div>
          <Dialog.Close asChild>
            <Button variant="outline" className="mt-4 h-11 w-full rounded-xl">
              Fechar
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
