import BackendUI from "./backend.js";
import WebDAV from "../../backend/webdav.js";
import * as app from "../../my-mind.js";
import { repo as formatRepo } from "../../format/format.js";


function normalizePath(base: string, filename?: string): string {
	let url = base.trim();
	if (filename) {
		if (url && !url.endsWith("/")) {
			url += "/";
		}
		url += filename;
	}
	return url.replace(/([^:/])\/+/g, "$1/");
}

function getParentPath(url: string): string {
	let trimmed = url.trim();
	if (!trimmed || trimmed.indexOf("/") === -1) {
		return trimmed;
	}
	let lastIndex = trimmed.lastIndexOf("/");
	if (lastIndex === -1) {
		return trimmed;
	}
	if (lastIndex === 0) {
		return "/";
	}
	let parent = trimmed.substring(0, lastIndex);
	return parent;
}

interface State {
	url: string;
}

export default class WebDAVUI extends BackendUI<WebDAV> {
	protected current = "";

	constructor() {
		super(new WebDAV(), "Generic WebDAV");

		this.url.value = localStorage.getItem(`${this.prefix}.url`) || "";
	}

	get url() { return this.node.querySelector<HTMLInputElement>(".url")!; }

	getState(): State {
		let data = { url: this.current };
		return data;
	}

	setState(data: State) {
		this.load(data.url);
	}

	async save() {
		app.setThrobber(true);

		var map = app.currentMap;
		var url = this.url.value;
		localStorage.setItem(`${this.prefix}.url`, url);

		if (!url.match(/\.mymind$/)) {
			let filename = `${map.name}.${formatRepo.get("native")!.extension}`;
			url = normalizePath(url, filename);
		}

		this.current = url;
		let json = map.toJSON();
		let data = formatRepo.get("native")!.to(json);

		try {
			await this.backend.save(data, url);
			this.saveDone();
		} catch (e) {
			this.error(e);
		}
	}

	async load(url = this.url.value) {
		this.current = url;
		app.setThrobber(true);

		var parentPath = getParentPath(url);
		this.url.value = parentPath;
		localStorage.setItem(`${this.prefix}.url`, this.url.value);

		try {
			let data = await this.backend.load(url);
			let json = formatRepo.get("native")!.from(data);
			this.loadDone(json);
		} catch (e) {
			this.error(e);
		}
	}
}
