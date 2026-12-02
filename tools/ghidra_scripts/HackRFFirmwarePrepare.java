// Original static Cortex-M4 vector preparation for official HackRF One firmware.
// No emulation, firmware patching, M0 execution, USB or RF access.
//@category Html5.SDR
import java.math.BigInteger;
import java.util.*;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.lang.Register;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.SourceType;

public class HackRFFirmwarePrepare extends GhidraScript {
    @Override public void run() throws Exception {
        if (!currentProgram.getLanguageID().getIdAsString().equals("ARM:LE:32:Cortex") || currentProgram.getImageBase().getOffset() != 0) throw new IllegalStateException("Expected ARM Cortex little-endian raw shadow view at zero");
        long size = 0;
        for (MemoryBlock block : currentProgram.getMemory().getBlocks()) size += block.getSize();
        if (size < 1028 || size > 1048576) throw new IllegalStateException("Firmware bound invalid");
        long stack = Integer.toUnsignedLong(currentProgram.getMemory().getInt(toAddr(0)));
        long reset = Integer.toUnsignedLong(currentProgram.getMemory().getInt(toAddr(4)));
        if (stack < 0x10080000L || stack > 0x10088000L || (stack & 7) != 0 || (reset & 1) == 0 || (reset & ~1L) < 0x400 || (reset & ~1L) >= size) throw new IllegalStateException("LPC4320 shadow/vector evidence invalid");
        Register thumb = currentProgram.getRegister("TMode");
        if (thumb == null) throw new IllegalStateException("Cortex Thumb register unavailable");
        for (MemoryBlock block : currentProgram.getMemory().getBlocks()) {
            block.setExecute(true);
            currentProgram.getProgramContext().setValue(thumb, block.getStart(), block.getEnd(), BigInteger.ONE);
        }
        Set<Long> seen = new LinkedHashSet<>();
        for (int offset = 0; offset < 0x400; offset += 4) createDWord(toAddr(offset));
        for (int offset = 4; offset < 0x400; offset += 4) {
            monitor.checkCanceled();
            long pointer = Integer.toUnsignedLong(currentProgram.getMemory().getInt(toAddr(offset)));
            long value = pointer & ~1L;
            if ((pointer & 1) == 0 || value < 0x400 || value >= size || !seen.add(value)) continue;
            Address entry = toAddr(value);
            currentProgram.getSymbolTable().addExternalEntryPoint(entry);
            disassemble(entry);
            if (getFunctionAt(entry) == null) createFunction(entry, offset == 4 ? "reset_handler" : "vector_handler_" + (offset / 4));
            if (offset == 4 && getFunctionAt(entry) != null) getFunctionAt(entry).setName("reset_handler", SourceType.USER_DEFINED);
        }
        println("HACKRF_STATIC_PREPARE vectors=" + seen.size() + " reset=" + Long.toHexString(reset & ~1L) + "; source-verified shadow VMA=0; no board/peripheral execution");
    }
}
