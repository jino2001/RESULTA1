import Layout from "./Layout";
import { ClientsProvider } from "../context/ClientsContext";
import { EmployeesProvider } from "../context/EmployeesContext";
import { ExpensesProvider } from "../context/ExpensesContext";
import { FinancialProvider } from "../context/FinancialContext";
import { InventoryProvider } from "../context/InventoryContext";
import { InvoicesProvider } from "../context/InvoicesContext";
import { SettingsProvider } from "../context/SettingsContext";

export default function ProtectedAppShell() {
  return (
    <InventoryProvider>
      <ClientsProvider>
        <FinancialProvider>
          <EmployeesProvider>
            <ExpensesProvider>
              <SettingsProvider>
                <InvoicesProvider>
                  <Layout />
                </InvoicesProvider>
              </SettingsProvider>
            </ExpensesProvider>
          </EmployeesProvider>
        </FinancialProvider>
      </ClientsProvider>
    </InventoryProvider>
  );
}
