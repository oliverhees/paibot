package com.paibot.pdfview

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** A PDF drawn with the system PdfRenderer; Android's WebView cannot show one. */
class PaiBotPdfViewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PaiBotPdfView")

    View(PaiBotPdfView::class) {
      Events("onLoadError")
      Prop("uri") { view: PaiBotPdfView, uri: String -> view.load(uri) }
      OnViewDestroys { view: PaiBotPdfView -> view.release() }
    }
  }
}
