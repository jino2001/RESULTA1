// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";

import { ThemeProvider } from "./context/ThemeContext.jsx"; // ← ახალი
import { AuthProvider } from "./context/AuthContext.jsx";
import { ClientsProvider } from "./context/ClientsContext.jsx";
import { InventoryProvider } from "./context/InventoryContext.jsx";
import { SettingsProvider } from "./context/SettingsContext.jsx";
import { InvoicesProvider } from "./context/InvoicesContext.jsx";
import { FinancialProvider } from "./context/FinancialContext.jsx";
import { EmployeesProvider } from "./context/EmployeesContext.jsx";
import { ExpensesProvider } from "./context/ExpensesContext.jsx";
import { DocumentTemplatesProvider } from "./context/DocumentTemplatesContext.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <FinancialProvider>
            <InventoryProvider>
              <ClientsProvider>
                <EmployeesProvider>
                  <ExpensesProvider>
                    <SettingsProvider>
                      <DocumentTemplatesProvider>
                        <InvoicesProvider>
                          <App />
                        </InvoicesProvider>
                      </DocumentTemplatesProvider>
                    </SettingsProvider>
                  </ExpensesProvider>
                </EmployeesProvider>
              </ClientsProvider>
            </InventoryProvider>
          </FinancialProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>,
);
