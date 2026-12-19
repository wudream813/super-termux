#ifndef TERMUX_CLI_H
#define TERMUX_CLI_H

#include <stdio.h>
#include <string.h>
#include "common.h"
#include "theme.h"
#include "keymap.h"

/* Both entry points dispatch here before console setup or config/session I/O. */
static int cli_run(int argc, char **argv) {
    const char *usage = "Usage: termux [--help | --version | --list-themes | --list-keys [--labels] | --export-theme NAME]";
    const char *opt = argv[1];
    if (argc == 2 && (!strcmp(opt, "--help") || !strcmp(opt, "-h"))) {
        puts(usage);
        puts("No arguments: start the multiplexer.\n"
             "  -V, --version        Print the build version\n"
             "      --list-themes    List built-in theme names\n"
             "      --list-keys [--labels]  List actions and shortcuts; optionally append Chinese labels\n"
             "      --export-theme   Write a built-in UI theme as INI to stdout");
    } else if (argc == 2 && (!strcmp(opt, "--version") || !strcmp(opt, "-V"))) {
        puts("super-termux " TERMUX_VERSION);
    } else if (argc == 2 && !strcmp(opt, "--list-themes")) {
        for (int i = 0; i < theme_count(); i++) puts(theme_name_at(i));
    } else if (!strcmp(opt, "--list-keys") &&
               (argc == 2 || (argc == 3 && !strcmp(argv[2], "--labels")))) {
        keymap_init();
        for (int i = 0; i < keymap_action_count(); i++) {
            int action = keymap_action_at(i);
            char combo[128];
            keymap_describe(action, combo, sizeof(combo));
            printf("%s\t%s", keymap_action_name(action), combo);
            if (argc == 3) printf("\t%s", keymap_action_label(action));
            putchar('\n');
        }
    } else if (argc == 3 && !strcmp(opt, "--export-theme")) {
        theme_init();
        if (!theme_set_by_name(argv[2])) {
            fputs("Unknown theme. See --list-themes.\n", stderr);
            return 2;
        }
        theme_apply();
        printf("[general]\ntheme = %s\n\n[theme]\n", theme_name());
        for (int i = 0; i < TH_ROLE_COUNT; i++) {
            int r, g, b;
            theme_role_rgb(i, &r, &g, &b);
            printf("%s = #%02x%02x%02x\n", theme_role_name(i), r, g, b);
        }
    } else {
        fprintf(stderr, "%s\n", usage);
        return 2;
    }
    return fflush(stdout) == EOF || ferror(stdout) ? 1 : 0;
}
#endif
