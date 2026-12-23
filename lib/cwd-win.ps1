param([string]$ProcessId)

$ids = @()
if ($ProcessId) {
  $ids = $ProcessId.Split(",") | ForEach-Object { [int]$_ }
}

$code = @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class NativeCwd {
  [StructLayout(LayoutKind.Sequential)]
  public struct PROCESS_BASIC_INFORMATION {
    public IntPtr Reserved1;
    public IntPtr PebBaseAddress;
    public IntPtr Reserved2_0;
    public IntPtr Reserved2_1;
    public IntPtr UniqueProcessId;
    public IntPtr Reserved3;
  }

  [DllImport("ntdll.dll")]
  public static extern int NtQueryInformationProcess(IntPtr processHandle, int pic, ref PROCESS_BASIC_INFORMATION pbi, int cb, out int pSize);

  [DllImport("kernel32.dll")]
  public static extern IntPtr OpenProcess(int access, bool inherit, int pid);

  [DllImport("kernel32.dll")]
  public static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr addr, byte[] buffer, int size, out int read);

  [DllImport("kernel32.dll")]
  public static extern bool CloseHandle(IntPtr handle);

  public static string GetCwd(int pid) {
    IntPtr h = OpenProcess(0x0410, false, pid);
    if (h == IntPtr.Zero) return "";
    try {
      var pbi = new PROCESS_BASIC_INFORMATION();
      int ret;
      if (NtQueryInformationProcess(h, 0, ref pbi, Marshal.SizeOf(pbi), out ret) != 0) return "";
      byte[] buf = new byte[8];
      int read;
      if (!ReadProcessMemory(h, IntPtr.Add(pbi.PebBaseAddress, 0x20), buf, 8, out read)) return "";
      IntPtr procParams = (IntPtr)BitConverter.ToInt64(buf, 0);
      byte[] us = new byte[16];
      if (!ReadProcessMemory(h, IntPtr.Add(procParams, 0x38), us, 16, out read)) return "";
      ushort len = BitConverter.ToUInt16(us, 0);
      IntPtr strPtr = (IntPtr)BitConverter.ToInt64(us, 8);
      if (len == 0 || strPtr == IntPtr.Zero) return "";
      byte[] str = new byte[len];
      if (!ReadProcessMemory(h, strPtr, str, len, out read)) return "";
      return Encoding.Unicode.GetString(str).TrimEnd('\\');
    } finally { CloseHandle(h); }
  }
}
'@

Add-Type -TypeDefinition $code
foreach ($id in $ids) {
  $cwd = [NativeCwd]::GetCwd($id)
  Write-Output ("{0}`t{1}" -f $id, $cwd)
}
