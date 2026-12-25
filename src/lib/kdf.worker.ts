import { derive, type Kdf } from "./kdf"

// The raw key exists only in here. The page receives CryptoKeys it can use but not read.
self.onmessage = async (e: MessageEvent<{ password: string; kdf: Kdf }>) => {
  try {
    self.postMessage({ keys: await derive(e.data.password, e.data.kdf) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
