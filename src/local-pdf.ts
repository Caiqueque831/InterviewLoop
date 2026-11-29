// PDF text extraction runs locally, including recovery of incomplete older imports.
export async function openLocalPdf(buffer: ArrayBuffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const {default:workerUrl} = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const localAsset = (devFolder:string, buildFolder:string) => new URL(
    import.meta.env.DEV ? '/node_modules/pdfjs-dist/' + devFolder + '/' : import.meta.env.BASE_URL + buildFolder + '/', document.baseURI,
  ).href
  return pdfjs.getDocument({data:buffer, cMapPacked:true, cMapUrl:localAsset('cmaps','pdf-cmaps'),
    standardFontDataUrl:localAsset('standard_fonts','pdf-fonts'), wasmUrl:localAsset('wasm','pdf-wasm'),
    iccUrl:localAsset('iccs','pdf-icc')})
}
