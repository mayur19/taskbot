/**
 * Vocabulary for generated pages. Synonym groups drive the reword mutation;
 * the translation table drives the language swap (TB-215). All words are
 * generic UI copy; nothing here names a real product, person or company.
 */
export const ACTION_SYNONYMS: string[][] = [
  ["Sign in", "Log in", "Sign on", "Enter"],
  ["Sign out", "Log out", "Leave"],
  ["Submit", "Send", "Continue", "Confirm"],
  ["Save", "Save changes", "Apply", "Update"],
  ["Cancel", "Discard", "Never mind", "Close"],
  ["Delete", "Remove", "Trash", "Erase"],
  ["Edit", "Modify", "Change"],
  ["Search", "Find", "Look up", "Go"],
  ["Next", "Forward", "Continue"],
  ["Back", "Previous", "Return"],
  ["Add to cart", "Add to basket", "Buy", "Add"],
  ["Checkout", "Check out", "Proceed to payment", "Pay now"],
  ["Download", "Export", "Get file"],
  ["Upload", "Import", "Attach"],
  ["View", "Open", "Details", "Show"],
  ["Create", "New", "Add new"],
  ["Refresh", "Reload", "Sync"],
  ["Help", "Support", "Get help"],
  ["Settings", "Preferences", "Options"],
  ["Filter", "Narrow", "Refine"],
];

export const FIELD_LABELS: string[][] = [
  ["Email", "Email address", "E-mail"],
  ["Password", "Passphrase", "Your password"],
  ["Username", "User name", "Login name"],
  ["First name", "Given name", "Forename"],
  ["Last name", "Family name", "Surname"],
  ["Phone", "Phone number", "Telephone"],
  ["Address", "Street address", "Address line 1"],
  ["City", "Town", "City or town"],
  ["Postal code", "ZIP code", "Postcode"],
  ["Company", "Organisation", "Business name"],
  ["Quantity", "Qty", "Amount"],
  ["Notes", "Comments", "Remarks"],
  ["Start date", "From", "Begins"],
  ["End date", "To", "Ends"],
  ["Description", "Summary", "Details"],
];

export const NOUNS = [
  "Invoice", "Order", "Ticket", "Project", "Report", "Customer", "Shipment",
  "Task", "Document", "Account", "Booking", "Product", "Request", "Asset",
  "Contract", "Batch", "Session", "Campaign", "Device", "Lesson",
];

export const ADJECTIVES = [
  "Pending", "Active", "Archived", "Draft", "Approved", "Overdue", "New",
  "Closed", "Open", "Flagged", "Shared", "Recent", "Priority",
];

export const SECTION_TITLES = [
  "Overview", "Recent activity", "Your items", "Account details", "Billing",
  "Notifications", "Team", "Results", "Summary", "Getting started",
];

export const CLASS_WORDS = [
  "btn", "button", "primary", "secondary", "link", "card", "row", "col",
  "container", "wrapper", "item", "list", "header", "footer", "nav", "menu",
  "field", "input", "form", "group", "label", "title", "content", "panel",
  "table", "cell", "action", "toolbar", "badge", "icon", "muted", "large",
  "small", "active", "disabled", "grid", "flex", "stack", "inline", "box",
];

/** Small translation table for the language-swap mutation (TB-215). */
export const TRANSLATIONS: Record<string, Record<string, string>> = {
  es: { "Sign in": "Iniciar sesión", Submit: "Enviar", Save: "Guardar", Cancel: "Cancelar", Delete: "Eliminar", Search: "Buscar", Next: "Siguiente", Back: "Atrás", Email: "Correo", Password: "Contraseña" },
  de: { "Sign in": "Anmelden", Submit: "Absenden", Save: "Speichern", Cancel: "Abbrechen", Delete: "Löschen", Search: "Suchen", Next: "Weiter", Back: "Zurück", Email: "E-Mail", Password: "Passwort" },
  fr: { "Sign in": "Se connecter", Submit: "Envoyer", Save: "Enregistrer", Cancel: "Annuler", Delete: "Supprimer", Search: "Rechercher", Next: "Suivant", Back: "Retour", Email: "Courriel", Password: "Mot de passe" },
};

export function synonymGroup(text: string, groups: string[][]): string[] | null {
  for (const g of groups) if (g.includes(text)) return g;
  return null;
}
