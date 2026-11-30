using System.Diagnostics;
using System.Text.RegularExpressions;

namespace LeanUI.Runtime;

public sealed record LeanDiagnostic(
    string File,
    int Line,
    int Column,
    string Severity,
    string Message);

public sealed record LeanVerificationResult(
    bool Success,
    int ExitCode,
    string Command,
    TimeSpan Duration,
    string StandardOutput,
    string StandardError,
    IReadOnlyList<LeanDiagnostic> Diagnostics);

/// <summary>
/// Cross-platform bridge that invokes the real Lean 4 compiler (`lean` / `lake`) from any .NET app or test suite.
/// </summary>
public static partial class LeanVerifierRunner
{
    [GeneratedRegex(@"^(?<file>[^:]+):(?<line>\d+):(?<col>\d+):\s*(?<sev>error|warning|info):\s*(?<msg>.+)$", RegexOptions.Multiline)]
    private static partial Regex LeanDiagRegex();

    /// <summary>Locate the Lean 4 or Lake executable on PATH or under ~/.elan/bin.</summary>
    public static string? FindExecutable(string toolName = "lean")
    {
        var ext = OperatingSystem.IsWindows() ? ".exe" : string.Empty;
        var fileName = toolName.EndsWith(ext, StringComparison.OrdinalIgnoreCase) ? toolName : toolName + ext;

        var userHome = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        if (!string.IsNullOrWhiteSpace(userHome))
        {
            var elanCandidate = Path.Combine(userHome, ".elan", "bin", fileName);
            if (File.Exists(elanCandidate)) return elanCandidate;
        }

        var pathEnv = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
        foreach (var dir in pathEnv.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
        {
            var candidate = Path.Combine(dir.Trim(), fileName);
            if (File.Exists(candidate)) return candidate;
        }

        return null;
    }

    public static bool IsLeanInstalled() => FindExecutable("lean") is not null;

    /// <summary>Verify a standalone `.lean` specification file using the real Lean 4 compiler.</summary>
    public static Task<LeanVerificationResult> VerifyFileAsync(
        string leanFilePath,
        string? workingDirectory = null,
        CancellationToken cancellationToken = default)
    {
        if (!File.Exists(leanFilePath))
        {
            throw new FileNotFoundException("Lean 4 specification file not found.", leanFilePath);
        }

        var leanBin = FindExecutable("lean")
            ?? throw new InvalidOperationException("Lean 4 executable ('lean') was not found on PATH or in ~/.elan/bin.");

        return RunProcessAsync(
            leanBin,
            $"\"{leanFilePath}\"",
            workingDirectory ?? Path.GetDirectoryName(Path.GetFullPath(leanFilePath)) ?? Environment.CurrentDirectory,
            cancellationToken);
    }

    /// <summary>Verify an entire Lake project (directory containing `lakefile.lean`) via `lake build`.</summary>
    public static Task<LeanVerificationResult> VerifyLakeProjectAsync(
        string lakeProjectDir,
        CancellationToken cancellationToken = default)
    {
        if (!Directory.Exists(lakeProjectDir))
        {
            throw new DirectoryNotFoundException($"Lean Lake project directory not found: {lakeProjectDir}");
        }

        var lakeBin = FindExecutable("lake")
            ?? throw new InvalidOperationException("Lean Lake executable ('lake') was not found on PATH or in ~/.elan/bin.");

        return RunProcessAsync(lakeBin, "build", lakeProjectDir, cancellationToken);
    }

    /// <summary>Verify a `.lean` file inside a Lake workspace using `lake env lean`.</summary>
    public static Task<LeanVerificationResult> VerifyFileInLakeEnvAsync(
        string lakeProjectDir,
        string leanFilePath,
        CancellationToken cancellationToken = default)
    {
        var lakeBin = FindExecutable("lake")
            ?? throw new InvalidOperationException("Lean Lake executable ('lake') was not found on PATH or in ~/.elan/bin.");

        return RunProcessAsync(lakeBin, $"env lean \"{leanFilePath}\"", lakeProjectDir, cancellationToken);
    }

    public static IReadOnlyList<LeanDiagnostic> ParseDiagnostics(string output)
    {
        if (string.IsNullOrWhiteSpace(output)) return Array.Empty<LeanDiagnostic>();
        var list = new List<LeanDiagnostic>();
        foreach (Match match in LeanDiagRegex().Matches(output))
        {
            list.Add(new LeanDiagnostic(
                match.Groups["file"].Value.Trim(),
                int.TryParse(match.Groups["line"].Value, out var ln) ? ln : 0,
                int.TryParse(match.Groups["col"].Value, out var col) ? col : 0,
                match.Groups["sev"].Value.Trim(),
                match.Groups["msg"].Value.Trim()));
        }
        return list;
    }

    private static async Task<LeanVerificationResult> RunProcessAsync(
        string executable,
        string arguments,
        string workingDirectory,
        CancellationToken cancellationToken)
    {
        var sw = Stopwatch.StartNew();
        var psi = new ProcessStartInfo
        {
            FileName = executable,
            Arguments = arguments,
            WorkingDirectory = workingDirectory,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true
        };

        // Ensure ~/.elan/bin is present on PATH for child toolchains
        var userHome = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        if (!string.IsNullOrWhiteSpace(userHome))
        {
            var elanDir = Path.Combine(userHome, ".elan", "bin");
            if (Directory.Exists(elanDir))
            {
                var currentPath = psi.Environment.TryGetValue("PATH", out var p) ? p : Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
                psi.Environment["PATH"] = elanDir + Path.PathSeparator + currentPath;
            }
        }

        using var proc = Process.Start(psi)
            ?? throw new InvalidOperationException($"Failed to start Lean 4 process: {executable} {arguments}");

        var stdoutTask = proc.StandardOutput.ReadToEndAsync(cancellationToken);
        var stderrTask = proc.StandardError.ReadToEndAsync(cancellationToken);
        await proc.WaitForExitAsync(cancellationToken).ConfigureAwait(false);
        sw.Stop();

        var stdout = await stdoutTask.ConfigureAwait(false);
        var stderr = await stderrTask.ConfigureAwait(false);
        var diagnostics = ParseDiagnostics(stdout + "\n" + stderr);

        return new LeanVerificationResult(
            proc.ExitCode == 0,
            proc.ExitCode,
            $"{Path.GetFileName(executable)} {arguments}",
            sw.Elapsed,
            stdout,
            stderr,
            diagnostics);
    }
}
