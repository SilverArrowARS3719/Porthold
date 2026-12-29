# Layout for the window that opens with Porthold.dmg.
import os

app = defines["app"]  # noqa: F821
name = os.path.basename(app)

format = "ULMO"
filesystem = "HFS+"
files = [app]
symlinks = {"Applications": "/Applications"}
icon = os.path.join(app, "Contents", "Resources", "AppIcon.icns")
background = defines["background"]  # noqa: F821

show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False
window_rect = ((200, 160), (640, 428))
default_view = "icon-view"
icon_size = 112
text_size = 13
arrange_by = None
icon_locations = {name: (170, 190), "Applications": (470, 190)}
