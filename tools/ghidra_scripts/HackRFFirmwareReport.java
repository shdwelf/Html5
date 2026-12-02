// Bounded static disassembly/decompiler + crypto-name inventory. No execution.
//@category Html5.SDR
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import com.google.gson.*;
import ghidra.app.decompiler.*;
import ghidra.app.script.GhidraScript;
import ghidra.framework.Application;
import ghidra.program.model.listing.*;

public class HackRFFirmwareReport extends GhidraScript {
    @Override public void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 1) throw new IllegalArgumentException("Expected static reports directory");
        File out = new File(args[0]);
        if (!out.isDirectory()) throw new IOException("Reports directory missing");
        File target = new File(out, "hackrf-one.ghidra.json");
        if (target.exists()) throw new IOException("Refusing stale report overwrite");
        long reset = Integer.toUnsignedLong(currentProgram.getMemory().getInt(toAddr(4))) & ~1L;
        Function resetFunction = getFunctionAt(toAddr(reset));
        if (resetFunction == null) throw new IllegalStateException("No reset-handler function after analysis");
        JsonObject report = new JsonObject();
        report.addProperty("schema", "hackrf-ghidra-static/1");
        report.addProperty("ghidraVersion", Application.getApplicationVersion());
        report.addProperty("sha256", currentProgram.getExecutableSHA256());
        report.addProperty("language", currentProgram.getLanguageID().getIdAsString());
        report.addProperty("format", currentProgram.getExecutableFormat());
        report.addProperty("loadBase", currentProgram.getImageBase().getOffset());
        report.addProperty("resetAddress", reset);
        report.addProperty("functions", currentProgram.getFunctionManager().getFunctionCount());
        report.addProperty("scope", "Static flat M4 shadow view, not a full LPC4320 map. Embedded M0/CPLD/flash data are not certified M4 instructions. No firmware/USB/RF execution, emulated VM, radio decryption or encryption proof.");
        long instructions = 0;
        try (PrintWriter writer = new PrintWriter(new OutputStreamWriter(new FileOutputStream(new File(out, "hackrf-one.asm")), StandardCharsets.UTF_8))) {
            writer.println("; Static Ghidra Cortex-M4 view at shadow address 0. No execution.");
            InstructionIterator iterator = currentProgram.getListing().getInstructions(true);
            while (iterator.hasNext() && instructions < 200000) {
                monitor.checkCanceled(); Instruction instruction = iterator.next();
                writer.println(instruction.getAddress() + "\t" + instruction.toString()); instructions++;
            }
            report.addProperty("instructionInventoryTruncated", iterator.hasNext());
        }
        report.addProperty("instructions", instructions);
        JsonArray crypto = new JsonArray(); int examined = 0;
        DataIterator strings = currentProgram.getListing().getDefinedData(true);
        while (strings.hasNext() && examined++ < 100000 && crypto.size() < 100) {
            monitor.checkCanceled(); Data d = strings.next();
            if (!d.hasStringValue() || d.getValue() == null) continue;
            String text = String.valueOf(d.getValue());
            if (!text.toLowerCase(Locale.ROOT).matches(".*(aes|chacha|poly1305|sha256|sha-256|sha1|md5|mbedtls|openssl|encrypt|decrypt|cipher).*")) continue;
            JsonObject row = new JsonObject(); row.addProperty("address", d.getAddress().getOffset()); row.addProperty("text", text.substring(0, Math.min(200, text.length()))); crypto.add(row);
        }
        report.add("cryptoStringIndicators", crypto);
        LinkedHashSet<Function> selected = new LinkedHashSet<>(); selected.add(resetFunction);
        FunctionIterator all = currentProgram.getFunctionManager().getFunctions(true);
        while (all.hasNext() && selected.size() < 12) { Function f = all.next(); if (!f.isExternal() && !f.isThunk()) selected.add(f); }
        JsonArray decompiles = new JsonArray(); DecompInterface decompiler = new DecompInterface();
        try {
            decompiler.toggleCCode(true); decompiler.toggleSyntaxTree(true);
            if (!decompiler.openProgram(currentProgram)) throw new IllegalStateException("Decompiler failed: " + decompiler.getLastMessage());
            for (Function f : selected) {
                monitor.checkCanceled(); DecompileResults result = decompiler.decompileFunction(f, 30, monitor);
                boolean ok = result != null && result.decompileCompleted() && result.getDecompiledFunction() != null;
                JsonObject row = new JsonObject(); row.addProperty("name", f.getName()); row.addProperty("address", f.getEntryPoint().getOffset()); row.addProperty("completed", ok);
                String code = ok ? result.getDecompiledFunction().getC() : ""; row.addProperty("code", code.substring(0, Math.min(14000, code.length()))); row.addProperty("codeTruncated", code.length() > 14000);
                row.addProperty("message", result == null ? "no result" : result.getErrorMessage()); decompiles.add(row);
            }
        } finally { decompiler.dispose(); }
        report.add("decompilations", decompiles);
        report.addProperty("scriptCompleted", true);
        try (Writer writer = new OutputStreamWriter(new FileOutputStream(target), StandardCharsets.UTF_8)) { new GsonBuilder().setPrettyPrinting().create().toJson(report, writer); writer.write("\n"); }
        println("HACKRF_STATIC_REPORT " + target.getAbsolutePath());
    }
}
