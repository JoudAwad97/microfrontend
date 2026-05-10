import React, { Suspense } from "react";
import { RemoteFrame } from "@final-mfe/ui";

class RemoteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <RemoteFrame
          title={`${this.props.name} unavailable`}
          detail="The shell stayed mounted while this remote failed."
        />
      );
    }

    return this.props.children;
  }
}

export function RemoteSlot({ name, children }) {
  return (
    <RemoteErrorBoundary name={name}>
      <Suspense
        fallback={
          <RemoteFrame
            title={`Loading ${name}`}
            detail="Fetching remoteEntry.js and its chunks at runtime."
          />
        }
      >
        {children}
      </Suspense>
    </RemoteErrorBoundary>
  );
}
