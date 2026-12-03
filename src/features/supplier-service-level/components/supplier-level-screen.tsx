"use client";

import SupplierLevelAccess from "./supplier-level-access";
import SupplierLinesView from "./supplier-lines-view";
import SupplierOrdersView from "./supplier-orders-view";

/** The client side of each supplier service level page: the permission check of its key, then its view. */
export default function SupplierLevelScreen({ view }: { view: "lines" | "orders" }) {
  return view === "lines" ? (
    <SupplierLevelAccess module="nivel-servicio-proveedores">{(permissions) => <SupplierLinesView permissions={permissions} />}</SupplierLevelAccess>
  ) : (
    <SupplierLevelAccess module="novedades-entrega-proveedores">{(permissions) => <SupplierOrdersView permissions={permissions} />}</SupplierLevelAccess>
  );
}
