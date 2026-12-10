/*
 * Entry point used by the browser worker: Module.ccall('main1', 'number', ['string'], [paramsXmlPath]).
 * It runs x2t's normal main() with one argument, the path of the conversion-parameters XML in the in-memory
 * file system, and returns x2t's exit code.
 *
 * Written for the IMAI wasm build of ONLYOFFICE core (AGPL-3.0-only, same terms as the file it is added to).
 * Copyright (c) 2026 IMAI Studio Inc. Based on ONLYOFFICE core by Ascensio System SIA.
 * SPDX-License-Identifier: AGPL-3.0-only
 */
int main(int argc, char** argv);

extern "C" {
// The name `main1` and its (char*) -> int shape are what runtime/x2t-worker.js calls.
int main1(char* paramsXmlPath)
{
	char arg0[1] = {0};
	char* argv[3] = {arg0, paramsXmlPath, nullptr};
	return main(2, argv);
}
}
