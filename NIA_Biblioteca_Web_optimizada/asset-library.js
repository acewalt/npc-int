// Three.js: supply an instance of GLTFLoader and the URL of this directory.
export class NiaAssetLibrary {
  constructor(loader, baseURL) {
    this.loader = loader;
    this.base = new URL(baseURL, document.baseURI);
    if (!this.base.pathname.endsWith("/")) this.base.pathname += "/";
    this.packs = new Map();
  }
  async init() {
    const response = await fetch(new URL("catalogo.json", this.base));
    if (!response.ok) throw new Error(`Catalogue: ${response.status}`);
    const catalogue = await response.json();
    this.assets = new Map(catalogue.assets.map(asset => [asset.id, asset]));
    return this;
  }
  async instantiate(id) {
    const asset = this.assets?.get(id);
    if (!asset) throw new Error(`Unknown asset: ${id}`);
    if (!this.packs.has(asset.biblioteca)) {
      const job = this.loader.loadAsync(new URL(asset.biblioteca, this.base).href);
      this.packs.set(asset.biblioteca, job);
      job.catch(() => this.packs.delete(asset.biblioteca));
    }
    const gltf = await this.packs.get(asset.biblioteca);
    const original = gltf.scene.getObjectByName(asset.nodo_biblioteca);
    if (!original) throw new Error(`Missing node: ${asset.nodo_biblioteca}`);
    const instance = original.clone(true);
    instance.position.set(0, 0, 0);
    instance.userData.assetId = id;
    // Geometry and materials are shared; clone materials before editing per instance.
    return instance;
  }
}
