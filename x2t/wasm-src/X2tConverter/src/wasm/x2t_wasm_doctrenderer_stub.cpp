/*
 * Stand-in for ONLYOFFICE's doctrenderer in the wasm build.
 *
 * The real doctrenderer runs the editors' JavaScript inside V8 or JavaScriptCore. A wasm module has neither, and x2t
 * only needs that engine for jobs that are not part of docx/xlsx/pptx <-> editor-binary conversion: applying
 * collaborative-edit change lists on the server, rendering to PDF/HTML/images through the JS editors, and building
 * JS caches. The browser editor does those in the page itself.
 * Each call below therefore reports failure instead of running JavaScript; conversions that do not go through the
 * engine are unaffected.
 *
 * Written for the IMAI wasm build of ONLYOFFICE core (AGPL-3.0-only, same terms as the code it replaces).
 * Copyright (c) 2026 IMAI Studio Inc. Based on ONLYOFFICE core by Ascensio System SIA.
 * SPDX-License-Identifier: AGPL-3.0-only
 */
#include "../../../DesktopEditor/doctrenderer/doctrenderer.h"
#include "../../../DesktopEditor/doctrenderer/docbuilder.h"

namespace NSDoctRenderer
{
	CDoctrenderer::CDoctrenderer(const std::wstring&) : m_pInternal(nullptr) {}
	void CDoctrenderer::LoadConfig(const std::wstring&, const std::wstring&) {}
	CDoctrenderer::~CDoctrenderer() {}

	bool CDoctrenderer::Execute(const std::wstring&, std::wstring& strError)
	{
		strError = L"doctrenderer is not available in the WebAssembly build";
		return false;
	}
	std::vector<std::wstring> CDoctrenderer::GetImagesInChanges() { return std::vector<std::wstring>(); }
	void CDoctrenderer::CreateCache(const std::wstring&, const std::wstring&) {}
	void CDoctrenderer::CreateSnapshots() {}
	void CDoctrenderer::SetAdditionalParam(const AdditionalParamType&, void*) {}

	void CDocBuilder::Initialize(const wchar_t*) {}
	void CDocBuilder::Dispose() {}
}
