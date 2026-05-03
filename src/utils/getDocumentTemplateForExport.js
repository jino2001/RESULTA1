import { buildDocumentHtml } from "./templateRenderer";
import { getDefaultTemplate } from "../templates/defaultDocumentTemplates";

export const getDocumentTemplateForExport = ({
  documentType,
  customTemplate,
  defaultTemplate,
} = {}) => {
  if (customTemplate?.html) return customTemplate;
  if (defaultTemplate) return defaultTemplate;
  if (documentType) return getDefaultTemplate(documentType);
  return null;
};

export const prepareRenderedDocumentForExport = ({
  documentType,
  customTemplate,
  defaultTemplate,
  data,
} = {}) => {
  const template = getDocumentTemplateForExport({
    documentType,
    customTemplate,
    defaultTemplate: defaultTemplate || (documentType ? getDefaultTemplate(documentType) : null),
  });

  if (!template) {
    return {
      template: null,
      html: "",
      css: "",
      fullHtml: "",
    };
  }

  const html = template.html || "";
  const css = template.css || "";
  const fullHtml = buildDocumentHtml({ html, css, data });

  return {
    template,
    html,
    css,
    fullHtml,
  };
};

/*
Example:

const activeTemplate = getActiveTemplate("invoice");
const result = prepareRenderedDocumentForExport({
  documentType: "invoice",
  customTemplate: activeTemplate,
  data: invoiceData,
});

Then use result.fullHtml for PDF/export rendering.
*/
