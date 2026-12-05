import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2, Sparkles, X } from 'lucide-react';

export interface ShareCardPayload {
  kicker: string;
  headline: string;
  subtitle: string;
  accentHex?: string;
  playerName: string;
  playerHandle: string;
  playerTrack: string;
  metrics: Array<{ label: string; value: string }>;
  shareText: string;
  shareUrl?: string;
}

interface ShareableCardModalProps {
  payload: ShareCardPayload | null;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.trim()}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function ShareableCardModal({ payload, onClose }: ShareableCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) {
      setPreviewUrl(null);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const accent = payload.accentHex || '#10B981';

    // Deep clinical gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#041219');
    bgGrad.addColorStop(0.55, '#071d27');
    bgGrad.addColorStop(1, '#030b10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle clinical grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Soft radial emerald spotlight at top right
    const glow = ctx.createRadialGradient(W * 0.8, H * 0.14, 20, W * 0.8, H * 0.14, 520);
    glow.addColorStop(0, `${accent}44`);
    glow.addColorStop(1, 'rgba(4, 18, 25, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer frame border
    drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 40);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brand header
    ctx.fillStyle = accent;
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('KNOWLEDGE QUEST · ENFERMAGEM CONCURSOS', 100, 140);

    // Subtle hairline separator
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(100, 174);
    ctx.lineTo(W - 100, 174);
    ctx.stroke();

    // Kicker
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(payload.kicker, 100, 260);

    // Main Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 72px "Plus Jakarta Sans", system-ui, sans-serif';
    const afterHeadlineY = wrapCanvasText(ctx, payload.headline, 100, 355, W - 200, 86, 3);

    // Subtitle
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 34px "Plus Jakarta Sans", system-ui, sans-serif';
    wrapCanvasText(ctx, payload.subtitle, 100, afterHeadlineY + 24, W - 200, 48, 3);

    // Metrics 2x2 grid
    const cardTop = 690;
    const cardGap = 28;
    const cardW = (W - 200 - cardGap) / 2;
    const cardH = 172;
    payload.metrics.slice(0, 4).forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 100 + col * (cardW + cardGap);
      const cy = cardTop + row * (cardH + cardGap);

      drawRoundedRect(ctx, cx, cy, cardW, cardH, 24);
      ctx.fillStyle = 'rgba(6, 20, 27, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(m.label, cx + 32, cy + 56);

      ctx.fillStyle = idx === 0 ? accent : '#FFFFFF';
      ctx.font = '800 50px "JetBrains Mono", monospace';
      ctx.fillText(m.value, cx + 32, cy + 128);
    });

    // Player identity footer card
    const footerY = 1095;
    drawRoundedRect(ctx, 100, footerY, W - 200, 155, 28);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fill();
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(payload.playerName, 140, footerY + 66);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${payload.playerHandle}  ·  ${payload.playerTrack}`, 140, footerY + 114);

    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [payload]);

  if (!payload) return null;

  const fullShareMessage = payload.shareUrl
    ? `${payload.shareText}\n${payload.shareUrl}`
    : payload.shareText;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(fullShareMessage)}`;

  const handleDownloadPng = () => {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = `knowledge-quest-enfermagem.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShareFeedback('Imagem PNG salva para postar nos Stories ou WhatsApp!');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(fullShareMessage);
      setCopied(true);
      setShareFeedback('Texto e link copiados para a área de transferência.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareFeedback('Não foi possível copiar automaticamente. Use o botão Baixar PNG.');
    }
  };

  const handleNativeShare = async () => {
    setShareFeedback(null);
    try {
      if (canvasRef.current && navigator.share) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current!.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File([blob], 'knowledge-quest-conquista.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: payload.headline,
              text: fullShareMessage,
              files: [file],
            });
            setShareFeedback('Cartão compartilhado com sucesso!');
            return;
          }
        }
        await navigator.share({
          title: payload.headline,
          text: fullShareMessage,
          url: payload.shareUrl,
        });
        setShareFeedback('Compartilhado com sucesso!');
        return;
      }
      handleDownloadPng();
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        handleDownloadPng();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cartão compartilhável"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-2xl bg-[#06141c] border-t sm:border border-emerald-400/25 shadow-2xl overflow-y-auto max-h-[92vh] pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-white/20 mx-auto mt-2.5" />
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-bold text-white truncate">
              Cartão Compartilhável · Stories e WhatsApp
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white/6 hover:bg-white/12 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 sm:gap-5 items-center">
          {/* Generated 4:5 Portrait Card Preview */}
          <div className="mx-auto w-full max-w-[190px] sm:max-w-[260px]">
            <canvas ref={canvasRef} className="hidden" />
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Cartão de conquista: ${payload.headline}`}
                className="w-full aspect-[4/5] rounded-xl border border-white/12 shadow-lg object-cover"
              />
            ) : (
              <div className="w-full aspect-[4/5] rounded-xl bg-[#041016] border border-white/10 flex items-center justify-center text-xs text-slate-400">
                Gerando cartão...
              </div>
            )}
          </div>

          {/* Share Actions */}
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-emerald-400">{payload.kicker}</p>
              <h4 className="font-display text-base sm:text-lg font-bold text-white mt-0.5">
                {payload.headline}
              </h4>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{payload.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleNativeShare}
                className="kq-cta-primary w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Compartilhar nos Stories / Apps</span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0c3b2e] hover:bg-[#114e3d] border border-emerald-400/35 text-emerald-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300" />
                <span>Enviar no WhatsApp</span>
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Baixar PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyText}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-300" />
                  )}
                  <span>{copied ? 'Copiado!' : 'Copiar texto'}</span>
                </button>
              </div>
            </div>

            {shareFeedback && (
              <p className="text-xs text-emerald-300 pt-1">{shareFeedback}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
