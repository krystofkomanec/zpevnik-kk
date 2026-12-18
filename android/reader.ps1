# Android always runs the interactive reader. The static song list is for file previews only.
function Get-AndroidReaderHtml([string]$Path, [int]$VersionCode = 0) {
    $source=[IO.File]::ReadAllText((Resolve-Path -LiteralPath $Path).Path)
    if ($VersionCode -gt 0) {
        $source=$source.Replace('id="count"',('id="count" data-apk="'+$VersionCode+'"'))
    }
    $start=$source.IndexOf('<noscript>',[StringComparison]::Ordinal)
    if ($start -lt 0) { return $source }
    $end=$source.IndexOf('</noscript>',$start,[StringComparison]::Ordinal)
    if ($end -lt 0 -or $source.Substring($start,$end-$start) -notmatch 'id="file-preview"') {
        throw 'Unexpected offline preview markup'
    }
    return $source.Remove($start,$end-$start+'</noscript>'.Length)
}
