// Form1.Designer.cs: original control bounds, labels, defaults and containment.
export function InitializeComponent() {
 document.querySelector('#window').insertAdjacentHTML('beforeend', `<canvas id="pictureBox1" class="PictureBox" style="left:110px;top:98px;width:576px;height:403px"></canvas>
<section id="panel1" class="Panel" style="left:0px;top:98px;width:111px;height:316px"><section id="groupBox1" class="GroupBox" style="left:0px;top:0px;width:110px;height:315px"><span class="legend">Canny edge</span>
<button id="button6" class="Button" style="left:4px;top:286px;width:100px;height:23px">Default</button>
<button id="button3" class="Button" style="left:4px;top:257px;width:100px;height:23px" aria-label="Canny detection" disabled>Canny<span hidden> detection</span></button>
<button id="button7" class="Button" style="left:4px;top:228px;width:100px;height:23px" disabled>Source image</button>
<span id="label114" class="Label" style="left:5px;top:162px;width:36px;height:13px">Lower</span>
<input id="trackBar4" class="TrackBar" style="left:4px;top:175px;width:100px;height:42px" type="range" aria-label="Lower" min="0" max="255" value="0" step="1"></input>
<span id="label110" class="Label" style="left:5px;top:91px;width:36px;height:13px">Upper</span>
<input id="trackBar3" class="TrackBar" style="left:4px;top:107px;width:100px;height:42px" type="range" aria-label="Upper" min="0" max="255" value="40" step="1"></input>
<span id="label118" class="Label" style="left:5px;top:23px;width:52px;height:13px">Deviation</span>
<span id="label121" class="Label" style="left:63px;top:23px;width:32px;height:15px">1.4</span>
<input id="trackBar5" class="TrackBar" style="left:4px;top:39px;width:99px;height:42px" type="range" aria-label="Deviation" min="0" max="400" value="140" step="1"></input>
<input id="label117" class="TextBox" style="left:63px;top:154px;width:31px;height:20px" type="text" value="0" aria-label="Lower"></input>
<input id="label113" class="TextBox" style="left:64px;top:85px;width:31px;height:20px" type="text" value="40" aria-label="Upper"></input>
</section>
</section>
<section id="panel2" class="Panel" style="left:0px;top:27px;width:689px;height:71px"><section id="groupBox2" class="GroupBox" style="left:0px;top:0px;width:686px;height:71px"><span class="legend">ASCII panel</span>
<button id="button2" class="Button" style="left:551px;top:38px;width:85px;height:23px" disabled>ASCII</button>
<span id="label2" class="Label" style="left:424px;top:15px;width:64px;height:13px">Text density</span>
<input id="trackBar1" class="TrackBar" style="left:424px;top:27px;width:113px;height:42px" type="range" aria-label="Text density" min="1" max="100" value="5" step="1"></input>
<button id="button4" class="Button" style="left:13px;top:38px;width:75px;height:23px">Text color</button>
<button id="button5" class="Button" style="left:95px;top:38px;width:75px;height:23px">Text font</button>
<button id="button9" class="Button" style="left:190px;top:38px;width:107px;height:23px">Color Background</button>
<label id="checkBox1" class="CheckBox" style="left:13px;top:17px;width:94px;height:17px"><input type="checkbox" id="checkBox1Input">Color adapting</label>
<label id="checkBox2" class="CheckBox" style="left:314px;top:17px;width:85px;height:17px"><input type="checkbox" id="checkBox2Input">Text rotation</label>
<label id="checkBox3" class="CheckBox" style="left:190px;top:17px;width:84px;height:17px"><input type="checkbox" id="checkBox3Input">Background</label>
<button id="button1" class="Button" style="left:314px;top:38px;width:85px;height:23px">Default</button>
<input id="label1" class="TextBox" style="left:497px;top:8px;width:31px;height:20px" type="text" value="5" aria-label="Text density"></input>
<span id="stav" class="Label" style="left:588px;top:15px;width:48px;height:13px">0%</span>
</section>
</section>
<section id="panel3" class="Panel" style="left:0px;top:413px;width:110px;height:75px"><section id="groupBox3" class="GroupBox" style="left:0px;top:0px;width:111px;height:74px"><span class="legend">Parameters</span>
<button id="button8" class="Button" style="left:6px;top:16px;width:97px;height:23px">Load params</button>
<button id="button10" class="Button" style="left:6px;top:45px;width:97px;height:23px">Save params</button>
</section>
</section>
`);
 document.querySelector('#button4').style.cssText += ';background:black;color:white';
 document.querySelector('#button9').style.cssText += ';background:black;color:black';
}
