import React, { useState } from "react";
import { createCartUpdatedDetail, dispatchCartUpdated } from "@final-mfe/contracts";
import { Kicker, Panel } from "@final-mfe/ui";
import styles from "./CartApp.module.css";

const products = [
  { name: "Federated panel", price: 49 },
  { name: "Runtime contract", price: 79 },
  { name: "Fresh remoteEntry", price: 29 }
];

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency"
  }).format(value);
}

export function CartApp() {
  const [items, setItems] = useState([]);

  const addProduct = (product) => {
    const nextItems = [...items, product];
    const total = nextItems.reduce((sum, item) => sum + item.price, 0);
    const detail = createCartUpdatedDetail({
      itemCount: nextItems.length,
      total
    });

    setItems(nextItems);
    dispatchCartUpdated(detail);
  };

  return (
    <Panel accent="amber">
      <Kicker tone="amber">Remote: cart</Kicker>
      <h2 className={styles.title}>Custom DOM events</h2>
      <p className={styles.copy}>
        The cart remote fires <code>user:cart-updated</code>. The shell listens
        without importing cart code.
      </p>

      <div className={styles.products}>
        {products.map((product) => (
          <button key={product.name} type="button" onClick={() => addProduct(product)}>
            <span>{product.name}</span>
            <strong>{formatCurrency(product.price)}</strong>
          </button>
        ))}
      </div>

      <div className={styles.total}>
        <span>Local cart items</span>
        <strong>{items.length}</strong>
      </div>
    </Panel>
  );
}
