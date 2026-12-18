// Port of main.cpp
import { Ui } from "./ui.js";
import { MainWindow } from "./mainwindow.js";

const w = new MainWindow(new Ui());
window.mainWindow = w;
