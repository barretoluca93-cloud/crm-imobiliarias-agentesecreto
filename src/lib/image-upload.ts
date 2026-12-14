export const IMAGE_UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp"];

export type ImageFit = { mode: "contain"; max: number; type: "image/png" } | { mode: "square"; size: number; type: "image/jpeg"; quality: number };

/** Lê um arquivo de imagem do navegador e devolve uma data URL redimensionada. */
export function resizeImageFile(file: File, fit: ImageFit): Promise<string> {
  if (!IMAGE_UPLOAD_TYPES.includes(file.type)) return Promise.reject(new Error("Use uma imagem PNG, JPG ou WEBP."));
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("Não foi possível ler a imagem."));
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return fail();
        if (fit.mode === "contain") {
          const scale = Math.min(1, fit.max / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL(fit.type));
        } else {
          const side = Math.min(img.width, img.height);
          canvas.width = fit.size; canvas.height = fit.size;
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, fit.size, fit.size);
          resolve(canvas.toDataURL(fit.type, fit.quality));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
