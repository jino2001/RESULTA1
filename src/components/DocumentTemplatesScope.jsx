import { DocumentTemplatesProvider } from "../context/DocumentTemplatesContext";

export default function DocumentTemplatesScope({ children }) {
  return <DocumentTemplatesProvider>{children}</DocumentTemplatesProvider>;
}
