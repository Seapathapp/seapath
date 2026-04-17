import type { AISProvider } from "./AISProvider";
import { DatalasticAdapter } from "./DatalasticAdapter";
import { NavAPIAdapter } from "./NavAPIAdapter";
import { FallbackProvider } from "./FallbackProvider";
import { MockAdapter } from "./MockAdapter";

function hasDatalastic(): boolean {
  return !!process.env.DATALASTIC_API_KEY;
}

function hasNavAPI(): boolean {
  return !!process.env.NAVAPI_API_KEY;
}

function isTestMode(): boolean {
  return process.env.AIS_TEST_MODE === "true";
}

export function getActiveProvider(): AISProvider {
  if (isTestMode()) {
    console.log("[AIS Provider] Using MockAdapter (AIS_TEST_MODE=true)");
    return new MockAdapter();
  } else if (hasDatalastic() && hasNavAPI()) {
    console.log("[AIS Provider] Using DatalasticAdapter + NavAPIAdapter (fallback)");
    return new FallbackProvider(new DatalasticAdapter(), new NavAPIAdapter());
  } else if (hasDatalastic()) {
    console.log("[AIS Provider] Using DatalasticAdapter");
    return new DatalasticAdapter();
  } else if (hasNavAPI()) {
    console.log("[AIS Provider] Using NavAPIAdapter (no Datalastic key)");
    return new NavAPIAdapter();
  } else {
    console.warn("[AIS Provider] WARNING: No AIS API keys set — AIS features will be unavailable");
    return new DatalasticAdapter();
  }
}

export function getHistoryProvider(): AISProvider {
  if (isTestMode()) {
    return new MockAdapter();
  }
  if (hasDatalastic() && hasNavAPI()) {
    return new FallbackProvider(new DatalasticAdapter(), new NavAPIAdapter());
  }
  if (hasDatalastic()) {
    return new DatalasticAdapter();
  }
  if (hasNavAPI()) {
    return new NavAPIAdapter();
  }
  return new DatalasticAdapter();
}

export { isTestMode };

export function getProviderName(): string {
  if (isTestMode()) return "mock";
  if (hasDatalastic() && hasNavAPI()) return "datalastic+navapi";
  if (hasNavAPI()) return "navapi";
  return "datalastic";
}

export function isAISConfigured(): boolean {
  return isTestMode() || hasDatalastic() || hasNavAPI();
}

export function resetProvider(): void {
}
